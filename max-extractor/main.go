package main

import (
    "bytes"
    "context"
    "crypto/rand"
    "database/sql"
    "embed"
    "encoding/base64"
    "encoding/json"
    "fmt"
    "io"
    "io/fs"
    "log"
    "net/http"
    "os"
    "path/filepath"
    "strings"
    "sync"
    "time"

    "github.com/anthropics/anthropic-sdk-go"
    "github.com/anthropics/anthropic-sdk-go/option"
    _ "modernc.org/sqlite"
)

//go:embed static
var staticFiles embed.FS

var DB *sql.DB
var anthropicKey string
var debugMode bool

// In-memory per-session store: sessionID (= the file_id returned by extraction)
// -> the extracted document text (JSON), held so /chat can answer questions about it.
var (
    sessionsMu sync.Mutex
    sessions   = map[string]string{}
)

func main() {
    anthropicKey = os.Getenv("ANTHROPIC_API_KEY")
    debugMode = os.Getenv("DEBUG") == "1" || strings.EqualFold(os.Getenv("DEBUG"), "true")
    port := os.Getenv("PORT")
    if port == "" {
        port = "8082"
    }

    dbPath := os.Getenv("INTAKE_DB_PATH")
    if dbPath == "" {
        home, _ := os.UserHomeDir()
        dbPath = filepath.Join(home, ".intake-assistant", "intake.db")
        os.MkdirAll(filepath.Dir(dbPath), 0755)
    }

    var err error
    DB, err = sql.Open("sqlite", dbPath)
    if err != nil {
        log.Fatalf("cannot open database: %v", err)
    }
    DB.Exec("PRAGMA journal_mode=WAL")
    DB.Exec("PRAGMA foreign_keys=ON")

    initDB()
    os.MkdirAll("./uploads", 0755)

    staticFS, _ := fs.Sub(staticFiles, "static")
    fileServer := http.FileServer(http.FS(staticFS))

    mux := http.NewServeMux()
    mux.HandleFunc("/api/upload", corsMiddleware(handleUpload))
    mux.HandleFunc("/api/extract/", corsMiddleware(handleExtract))
    mux.HandleFunc("/chat", corsMiddleware(handleChat))
    // Railway healthcheck target — always 200, no dependencies (works even without a key).
    mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
        w.WriteHeader(http.StatusOK)
        w.Write([]byte("ok"))
    })
    mux.HandleFunc("/api/health", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
        jsonResponse(w, http.StatusOK, map[string]string{"status": "ok"})
    }))
    mux.Handle("/", fileServer)

    log.Printf("Document Extractor running on port %s", port)
    if anthropicKey == "" {
        log.Println("WARNING: ANTHROPIC_API_KEY not set — /api/extract and /chat will return a clear error until it is set")
    }
    if debugMode {
        log.Println("DEBUG on — logging raw Anthropic HTTP responses")
    }
    log.Fatal(http.ListenAndServe(":"+port, mux))
}

func initDB() {
    DB.Exec(`
        CREATE TABLE IF NOT EXISTS files (
            id TEXT PRIMARY KEY,
            original_name TEXT NOT NULL,
            content_type TEXT NOT NULL DEFAULT '',
            storage_path TEXT NOT NULL,
            file_size INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS extractions (
            id TEXT PRIMARY KEY,
            file_id TEXT NOT NULL,
            raw_json TEXT NOT NULL DEFAULT '{}',
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (file_id) REFERENCES files(id)
        );
    `)
}

func corsMiddleware(next http.HandlerFunc) http.HandlerFunc {
    return func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("Access-Control-Allow-Origin", "*")
        w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
        if r.Method == "OPTIONS" {
            w.WriteHeader(http.StatusOK)
            return
        }
        next(w, r)
    }
}

func jsonResponse(w http.ResponseWriter, status int, data interface{}) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    json.NewEncoder(w).Encode(data)
}

func errorResponse(w http.ResponseWriter, status int, msg string) {
    jsonResponse(w, status, map[string]string{"error": msg})
}

func generateID() string {
    b := make([]byte, 16)
    rand.Read(b)
    return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:])
}

func handleUpload(w http.ResponseWriter, r *http.Request) {
    if r.Method != "POST" {
        errorResponse(w, http.StatusMethodNotAllowed, "Use POST to upload a file.")
        return
    }
    r.Body = http.MaxBytesReader(w, r.Body, 50<<20)
    if err := r.ParseMultipartForm(50 << 20); err != nil {
        errorResponse(w, http.StatusBadRequest, "File too large or invalid. Maximum 50MB.")
        return
    }
    file, header, err := r.FormFile("file")
    if err != nil {
        errorResponse(w, http.StatusBadRequest, "No file found in the upload.")
        return
    }
    defer file.Close()

    contentType := header.Header.Get("Content-Type")
    ext := strings.ToLower(filepath.Ext(header.Filename))
    if contentType == "" || contentType == "application/octet-stream" {
        switch ext {
        case ".pdf": contentType = "application/pdf"
        case ".jpg", ".jpeg": contentType = "image/jpeg"
        case ".png": contentType = "image/png"
        default: contentType = "application/octet-stream"
        }
    }
    if !strings.HasPrefix(contentType, "image/") && contentType != "application/pdf" {
        errorResponse(w, http.StatusBadRequest, "Unsupported file type. Please upload a PDF, JPEG, or PNG.")
        return
    }

    fileID := generateID()
    storagePath := filepath.Join("./uploads", fileID+ext)
    dst, _ := os.Create(storagePath)
    defer dst.Close()
    written, _ := io.Copy(dst, file)

    DB.Exec("INSERT INTO files (id, original_name, content_type, storage_path, file_size) VALUES (?, ?, ?, ?, ?)",
        fileID, header.Filename, contentType, storagePath, written)

    jsonResponse(w, http.StatusCreated, map[string]interface{}{
        "file_id": fileID, "original_name": header.Filename,
        "content_type": contentType, "size": written,
    })
}

func handleExtract(w http.ResponseWriter, r *http.Request) {
    path := strings.TrimPrefix(r.URL.Path, "/api/extract/")
    fileID := strings.TrimSuffix(path, "/")
    if fileID == "" {
        errorResponse(w, http.StatusBadRequest, "file_id is required")
        return
    }
    if r.Method == "GET" {
        var rawJSON string
        err := DB.QueryRow("SELECT raw_json FROM extractions WHERE file_id = ? ORDER BY created_at DESC LIMIT 1", fileID).Scan(&rawJSON)
        if err == sql.ErrNoRows {
            errorResponse(w, http.StatusNotFound, "No extraction found.")
            return
        }
        var data map[string]interface{}
        json.Unmarshal([]byte(rawJSON), &data)
        jsonResponse(w, http.StatusOK, map[string]interface{}{"file_id": fileID, "data": data})
        return
    }
    if r.Method != "POST" {
        errorResponse(w, http.StatusMethodNotAllowed, "Use POST or GET.")
        return
    }

    var originalName, contentType, storagePath string
    err := DB.QueryRow("SELECT original_name, content_type, storage_path FROM files WHERE id = ?", fileID).
        Scan(&originalName, &contentType, &storagePath)
    if err != nil {
        errorResponse(w, http.StatusNotFound, "File not found.")
        return
    }

    extractionID := generateID()
    if anthropicKey == "" {
        errorResponse(w, http.StatusServiceUnavailable, "ANTHROPIC_API_KEY is not set on the server. Set it and restart to enable extraction.")
        return
    }

    // Size guard: reject documents too large to be an invoice before spending money
    // on the extraction + transcription calls (also avoids the context-limit 400s).
    if n, cerr := countDocTokens(storagePath, contentType); cerr != nil {
        log.Printf("token pre-count failed for %s: %v — proceeding anyway", fileID, cerr)
    } else if n > maxDocTokens {
        errorResponse(w, http.StatusRequestEntityTooLarge,
            fmt.Sprintf("Document is too large (%d tokens; limit %d). This tool is for invoices and short documents, not large files.", n, maxDocTokens))
        return
    }

    extractedData, err := extractWithClaude(storagePath, contentType)
    if err != nil {
        errorResponse(w, http.StatusBadGateway, "Extraction failed: "+err.Error())
        return
    }
    rawJSON, _ := json.Marshal(extractedData)
    DB.Exec("INSERT INTO extractions (id, file_id, raw_json, status) VALUES (?, ?, ?, 'completed')", extractionID, fileID, string(rawJSON))

    // Hold the document's FULL TEXT in memory for this session (sessionId = file_id)
    // so /chat can answer questions about the whole document, not just the extracted
    // fields. Fall back to the extracted JSON if transcription fails.
    docText, terr := transcribeWithClaude(storagePath, contentType)
    if terr != nil {
        log.Printf("transcription failed for %s: %v — chat will use extracted fields only", fileID, terr)
        docText = string(rawJSON)
    }
    sessionsMu.Lock()
    sessions[fileID] = docText
    sessionsMu.Unlock()

    jsonResponse(w, http.StatusOK, map[string]interface{}{
        "extraction_id": extractionID, "file_id": fileID, "original_name": originalName,
        "data": extractedData, "source": "ai",
    })
}

// POST /chat — {sessionId, message}. Sends the session's extracted document text plus
// the user's question to Claude and returns {"answer": "..."} as JSON.
func handleChat(w http.ResponseWriter, r *http.Request) {
    if r.Method != "POST" {
        errorResponse(w, http.StatusMethodNotAllowed, "Use POST to chat.")
        return
    }
    if anthropicKey == "" {
        errorResponse(w, http.StatusServiceUnavailable, "ANTHROPIC_API_KEY is not set on the server. Set it and restart to enable chat.")
        return
    }
    var req struct {
        SessionID string `json:"sessionId"`
        Message   string `json:"message"`
    }
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        errorResponse(w, http.StatusBadRequest, "Invalid JSON body.")
        return
    }
    if strings.TrimSpace(req.Message) == "" {
        errorResponse(w, http.StatusBadRequest, "message is required.")
        return
    }
    sessionsMu.Lock()
    docText, ok := sessions[req.SessionID]
    sessionsMu.Unlock()
    if !ok {
        errorResponse(w, http.StatusNotFound, "No document found for this session. Upload and extract a document first.")
        return
    }
    answer, err := chatWithClaude(docText, req.Message)
    if err != nil {
        errorResponse(w, http.StatusBadGateway, "Chat failed: "+err.Error())
        return
    }
    jsonResponse(w, http.StatusOK, map[string]string{"answer": answer})
}

func chatWithClaude(docText, question string) (string, error) {
    system := "You are a helpful assistant answering questions about a document the user uploaded. " +
        "Here is the full text of the document:\n\n" + docText + "\n\n" +
        "Answer the user's question using this document. If the answer is not in the document, say so plainly."
    client := anthropicClient()
    msg, err := client.Messages.New(context.Background(), anthropic.MessageNewParams{
        Model:     "claude-opus-4-8",
        MaxTokens: 1024,
        System:    []anthropic.TextBlockParam{{Text: system}},
        Messages: []anthropic.MessageParam{
            anthropic.NewUserMessage(anthropic.NewTextBlock(question)),
        },
    })
    if err != nil {
        return "", err
    }
    var sb strings.Builder
    for _, block := range msg.Content {
        sb.WriteString(block.Text)
    }
    return strings.TrimSpace(sb.String()), nil
}

// anthropicClient builds the API client. When DEBUG is set, it attaches a middleware
// that logs the raw HTTP status and response body from Anthropic before the SDK parses
// it; otherwise no logging middleware is attached.
func anthropicClient() anthropic.Client {
    opts := []option.RequestOption{option.WithAPIKey(anthropicKey)}
    if debugMode {
        opts = append(opts, option.WithMiddleware(logRawResponse))
    }
    return anthropic.NewClient(opts...)
}

// logRawResponse logs the raw HTTP status and response body from Anthropic before the
// SDK parses it. Only the response is logged — the request (which carries the API key
// header) is never logged.
func logRawResponse(req *http.Request, next option.MiddlewareNext) (*http.Response, error) {
    resp, err := next(req)
    if err != nil {
        log.Printf("[anthropic] %s %s -> transport error: %v", req.Method, req.URL.Path, err)
        return resp, err
    }
    body, rerr := io.ReadAll(resp.Body)
    resp.Body.Close()
    if rerr != nil {
        log.Printf("[anthropic] %s %s -> status=%q (could not read body: %v)", req.Method, req.URL.Path, resp.Status, rerr)
        resp.Body = io.NopCloser(bytes.NewReader(nil))
        return resp, nil
    }
    log.Printf("[anthropic] %s %s -> status=%q\nraw body: %s", req.Method, req.URL.Path, resp.Status, string(body))
    resp.Body = io.NopCloser(bytes.NewReader(body)) // restore so the SDK can parse it
    return resp, nil
}

const maxDocTokens = 200000

// countDocTokens returns how many input tokens the document would cost — a cheap,
// generation-free pre-check used to reject oversized documents before the paid calls.
func countDocTokens(filePath, contentType string) (int64, error) {
    data, err := os.ReadFile(filePath)
    if err != nil {
        return 0, err
    }
    b64Data := base64.StdEncoding.EncodeToString(data)
    mediaType := contentType
    if mediaType == "" { mediaType = "application/octet-stream" }
    var fileBlock anthropic.ContentBlockParamUnion
    if mediaType == "application/pdf" {
        fileBlock = anthropic.NewDocumentBlock(anthropic.Base64PDFSourceParam{Data: b64Data})
    } else {
        fileBlock = anthropic.NewImageBlockBase64(mediaType, b64Data)
    }
    client := anthropicClient()
    ct, err := client.Messages.CountTokens(context.Background(), anthropic.MessageCountTokensParams{
        Model: "claude-opus-4-8",
        Messages: []anthropic.MessageParam{
            anthropic.NewUserMessage(fileBlock, anthropic.NewTextBlock("Extract the fields from this document.")),
        },
    })
    if err != nil {
        return 0, err
    }
    return ct.InputTokens, nil
}

// transcribeWithClaude returns the full plain-text of the document, used as chat context.
func transcribeWithClaude(filePath, contentType string) (string, error) {
    data, err := os.ReadFile(filePath)
    if err != nil {
        return "", err
    }
    b64Data := base64.StdEncoding.EncodeToString(data)
    mediaType := contentType
    if mediaType == "" { mediaType = "application/octet-stream" }

    var fileBlock anthropic.ContentBlockParamUnion
    if mediaType == "application/pdf" {
        fileBlock = anthropic.NewDocumentBlock(anthropic.Base64PDFSourceParam{Data: b64Data})
    } else {
        fileBlock = anthropic.NewImageBlockBase64(mediaType, b64Data)
    }
    prompt := "Transcribe all of the text in this document exactly as it appears, preserving structure (headings, lists, tables) as best you can in plain text. Output only the transcription — no commentary or explanations."

    client := anthropicClient()
    msg, err := client.Messages.New(context.Background(), anthropic.MessageNewParams{
        Model:     "claude-opus-4-8",
        MaxTokens: 4096,
        Messages: []anthropic.MessageParam{
            anthropic.NewUserMessage(fileBlock, anthropic.NewTextBlock(prompt)),
        },
    })
    if err != nil {
        return "", err
    }
    if msg.StopReason == anthropic.StopReasonRefusal {
        return "", fmt.Errorf("model refused to transcribe the document")
    }
    var sb strings.Builder
    for _, block := range msg.Content {
        sb.WriteString(block.Text)
    }
    return strings.TrimSpace(sb.String()), nil
}

func extractWithClaude(filePath, contentType string) (map[string]interface{}, error) {
    data, err := os.ReadFile(filePath)
    if err != nil {
        return nil, err
    }
    b64Data := base64.StdEncoding.EncodeToString(data)
    mediaType := contentType
    if mediaType == "" { mediaType = "application/octet-stream" }

    prompt := `You are a data extraction assistant. Return ONLY a single JSON object and nothing else — no explanations, no commentary, no markdown, and no text before or after it. Use exactly this shape:
{ "customer_name": null, "phone": null, "email": null, "address": null,
  "invoice_number": null, "date": null, "amount": null,
  "line_items": [{"description": null, "quantity": null, "rate": null}] }
Fill in the values found in the document (date as YYYY-MM-DD, amount as a number). For any field not present, use null. If there are no line items, use an empty array. Do not add fields. Output valid JSON only.`

    // PDFs go in a document block; images go in an image block.
    var fileBlock anthropic.ContentBlockParamUnion
    if mediaType == "application/pdf" {
        fileBlock = anthropic.NewDocumentBlock(anthropic.Base64PDFSourceParam{Data: b64Data})
    } else {
        fileBlock = anthropic.NewImageBlockBase64(mediaType, b64Data)
    }

    client := anthropicClient()
    msg, err := client.Messages.New(context.Background(), anthropic.MessageNewParams{
        // Opus 4.8: adaptive thinking is off unless set, and sampling params
        // (temperature/top_p/top_k) are rejected — so we send neither.
        Model:     "claude-opus-4-8",
        MaxTokens: 2000,
        Messages: []anthropic.MessageParam{
            anthropic.NewUserMessage(fileBlock, anthropic.NewTextBlock(prompt)),
        },
    })
    if err != nil {
        return nil, err
    }
    if msg.StopReason == anthropic.StopReasonRefusal {
        return nil, fmt.Errorf("model refused the extraction request")
    }

    var sb strings.Builder
    for _, block := range msg.Content {
        sb.WriteString(block.Text)
    }
    raw := sb.String()

    // Claude sometimes wraps the JSON in prose or code fences (common on non-invoice
    // docs, e.g. "{...}\n\nThis is not an invoice."). Pull out the JSON object — from
    // the first '{' to the last '}' — instead of parsing the whole reply.
    start := strings.Index(raw, "{")
    end := strings.LastIndex(raw, "}")
    if start < 0 || end < start {
        snippet := strings.TrimSpace(raw)
        if len(snippet) > 200 {
            snippet = snippet[:200]
        }
        return nil, fmt.Errorf("no JSON object found in model reply: %q", snippet)
    }

    var result map[string]interface{}
    if err := json.Unmarshal([]byte(raw[start:end+1]), &result); err != nil {
        return nil, fmt.Errorf("could not parse extracted JSON: %w", err)
    }
    return result, nil
}

func mockExtract(contentType string) map[string]interface{} {
    now := time.Now().Format("2006-01-02")
    if contentType == "application/pdf" {
        return map[string]interface{}{
            "customer_name": "ABC Construction Co.", "phone": "(555) 123-4567",
            "email": "billing@abcconstruction.com", "address": "123 Main Street, Portland, OR 97201",
            "invoice_number": "INV-2026-0842", "date": now, "amount": 8475.50,
            "line_items": []map[string]interface{}{
                {"description": "Framing — Phase 1 (Labor)", "quantity": 120, "rate": 45.00},
                {"description": "Materials — Lumber Package A", "quantity": 1, "rate": 2850.00},
                {"description": "Equipment Rental — Forklift (3 days)", "quantity": 3, "rate": 195.00},
            },
        }
    }
    return map[string]interface{}{
        "customer_name": "Johnson Electric", "phone": "(503) 555-9012",
        "email": "office@johnsonelectric.com", "address": "456 Oak Avenue, Portland, OR 97202",
        "invoice_number": "JE-2026-0331", "date": now, "amount": 3240.00,
        "line_items": []map[string]interface{}{
            {"description": "Electrical Rough-In — Unit 4B", "quantity": 1, "rate": 1800.00},
            {"description": "Panel Upgrade — 200A Service", "quantity": 1, "rate": 1200.00},
            {"description": "Permit and Inspection Fee", "quantity": 1, "rate": 240.00},
        },
    }
}

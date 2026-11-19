// Shared MediaRecorder helper. MP4 (H.264 + AAC), which the server accepts as is.
window.makeRecorder = async function makeRecorder(type, { videoBits, audioBits }) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    video: type === 'video' ? { width: 640, height: 480, frameRate: 24 } : false,
  });
  const mimeType = type === 'video' ? 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' : 'audio/mp4;codecs=mp4a.40.2';
  const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: audioBits, videoBitsPerSecond: type === 'video' ? videoBits : undefined });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((resolve) => {
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(await new Blob(chunks, { type: mimeType }).arrayBuffer());
    };
  });
  return { stream, start: () => rec.start(1000), stop: () => rec.state !== 'inactive' && rec.stop(), done };
};

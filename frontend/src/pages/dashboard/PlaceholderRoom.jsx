import React from 'react';

export default function PlaceholderRoom({ title, subtitle, icon }) {
  return (
    <div style={{
      minHeight: '60vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '48px 24px',
    }}>
      {icon && (
        <div style={{ fontSize: 56, marginBottom: 24 }}>{icon}</div>
      )}
      <h1 style={{
        fontSize: 32,
        fontWeight: 800,
        color: '#1e293b',
        marginBottom: 12,
        letterSpacing: '-0.5px',
      }}>
        {title}
      </h1>
      {subtitle && (
        <p style={{
          fontSize: 16,
          color: '#64748b',
          maxWidth: 420,
          lineHeight: 1.6,
          marginBottom: 32,
        }}>
          {subtitle}
        </p>
      )}
      <div style={{
        display: 'inline-block',
        background: '#f1f5f9',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: '8px 20px',
        fontSize: 13,
        fontWeight: 600,
        color: '#94a3b8',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
      }}>
        Coming Soon
      </div>
    </div>
  );
}

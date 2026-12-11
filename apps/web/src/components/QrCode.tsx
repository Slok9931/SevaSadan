import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface QrCodeProps {
  value: string;
  label: string;
  size?: number;
}

/** Draws a QR code in the browser. The value never leaves the device. */
export function QrCode({ value, label, size = 224 }: QrCodeProps) {
  const [source, setSource] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    // Plain black on white keeps the code readable by every scanner, so it is not themed.
    QRCode.toDataURL(value, { width: size * 2, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setSource(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!source) return <div style={{ width: size, height: size }} aria-hidden="true" />;
  return <img src={source} alt={label} width={size} height={size} />;
}

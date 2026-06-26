/**
 * AuthImage — renders a protected image.
 *
 * Uses <img src="URL?token=TOKEN"> which the browser loads natively
 * (no CORS preflight, no fetch(), no blob URLs).
 *
 * The token is read fresh from localStorage at render time so it is
 * always current. The backend auth middleware accepts token from both
 * the Authorization header AND the ?token= query param, so this works.
 *
 * Why NOT fetch() + blob URL:
 *  - fetch() with Authorization header triggers CORS preflight OPTIONS
 *  - Many Express setups don't handle OPTIONS → 404 → image never loads
 *  - Blob URLs add complexity (memory management, caching, AbortControllers)
 *  - <img src="?token="> is simpler, faster, and uses browser's built-in
 *    image loading pipeline (HTTP cache, parallel loading, decode optimisation)
 */
import { ImgHTMLAttributes } from 'react';
import { ImageIcon } from 'lucide-react';

interface AuthImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  /** The authenticated endpoint URL — token will be appended automatically */
  src: string;
  fallback?: React.ReactNode;
  wrapperClassName?: string;
}

function getToken() {
  return localStorage.getItem('token') || '';
}

export function AuthImage({
  src, alt, className, fallback, wrapperClassName, onError, ...rest
}: AuthImageProps) {
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-muted/40 ${wrapperClassName || className || ''}`}>
        {fallback || <ImageIcon className="w-6 h-6 text-muted-foreground/40" />}
      </div>
    );
  }

  // Append token as query param — works natively in <img> without CORS preflight
  const url = `${src}?token=${encodeURIComponent(getToken())}`;

  return (
    <img
      src={url}
      alt={alt}
      className={className}
      onError={(e) => {
        // Hide broken image icon; show placeholder background
        const el = e.currentTarget;
        el.style.display = 'none';
        const parent = el.parentElement;
        if (parent) {
          parent.classList.add('bg-muted/40');
          // Optionally show fallback icon
          const icon = document.createElement('div');
          icon.className = 'flex items-center justify-center w-full h-full';
          icon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/40"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`;
          parent.appendChild(icon);
        }
        if (onError) onError(e);
      }}
      {...rest}
    />
  );
}

export default AuthImage;

/**
 * downloadImage — downloads a protected image.
 * Uses fetch() + Authorization header (download is not subject to CORS display restrictions).
 */
export async function downloadImage(url: string, filename = 'image') {
  try {
    const token = localStorage.getItem('token') || '';
    // For download, try the ?token= URL directly first (simpler)
    const downloadUrl = `${url}?token=${encodeURIComponent(token)}`;
    const a = document.createElement('a');
    a.href = downloadUrl;
    if (!filename.includes('.')) filename = `${filename}.jpg`;
    a.download = filename;
    a.target   = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    console.error('Download failed:', err);
  }
}

import React, { useState } from 'react';
import { Building2 } from 'lucide-react';

export function SafeImage({ src, alt, className = '', fallbackLabel }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFF4FA] to-[#E2EAF4] text-[#475569] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="h-8 w-8 text-[#64748B]" strokeWidth={1.5} />
        {fallbackLabel ? (
          <span className="mt-2 text-xs font-medium text-[#475569]">{fallbackLabel}</span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

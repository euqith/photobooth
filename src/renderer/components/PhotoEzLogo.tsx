import React from 'react';
import { Camera } from 'lucide-react';

interface PhotoEzLogoProps {
  variant?: 'light' | 'dark' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const PhotoEzLogo: React.FC<PhotoEzLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
}) => {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  const textColor =
    variant === 'light'
      ? 'text-white'
      : variant === 'emerald'
      ? 'text-[#17212B] dark:text-white'
      : 'text-[#17212B]';

  const accentColor =
    variant === 'emerald' ? 'text-[#22B573]' : variant === 'light' ? 'text-[#22B573]' : 'text-[#22B573]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Placeholder Logo Mark — File logo resmi dapat diganti di sini */}
      <div
        className={`${iconSize} rounded-xl bg-gradient-to-br from-[#22B573] to-[#15945A] flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0`}
      >
        <Camera className={size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5'} />
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-black tracking-tight ${textColor}`}>
          Photo<span className={accentColor}>EZ</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mt-0.5">
            DSLR Photobooth SaaS
          </span>
        )}
      </div>
    </div>
  );
};

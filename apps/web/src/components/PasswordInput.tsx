'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  inputClassName?: string;
}

export function PasswordInput({
  className = '',
  inputClassName,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const baseClass =
    inputClassName ??
    'w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[14px] text-[#141414] dark:text-[#FFFFFF] focus:outline-none focus:border-[#C65D3B] dark:focus:border-[#C65D3B]';

  return (
    <div className={`relative ${className}`}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={baseClass}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[#6E6E74] hover:text-[#141414] dark:text-[#A1A1AA] dark:hover:text-[#FFFFFF] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

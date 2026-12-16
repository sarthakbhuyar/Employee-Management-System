import { useState } from 'react';

interface EmployeeAvatarProps {
  src?: string;
  firstName: string;
  lastName: string;
  size?: 'sm' | 'md' | 'lg';
}

export function EmployeeAvatar({ src, firstName, lastName, size = 'md' }: EmployeeAvatarProps) {
  const [failed, setFailed] = useState(false);

  const initials = `${firstName.charAt(0) || ''}${lastName.charAt(0) || ''}`.toUpperCase();

  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-16 h-16 text-lg'
        : 'w-9 h-9 text-xs';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${firstName} ${lastName}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold flex items-center justify-center shrink-0 select-none`}
      aria-label={`${firstName} ${lastName}`}
    >
      {initials || 'EM'}
    </div>
  );
}

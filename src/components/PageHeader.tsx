import React from 'react';
import { LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  icon: LucideIcon;
  subtitle: string;
  title: React.ReactNode;
  description: string;
  children?: React.ReactNode;
  className?: string;
  dark?: boolean;
}

export default function PageHeader({
  icon: Icon,
  subtitle,
  title,
  description,
  children,
  className = '',
  dark = false,
}: PageHeaderProps) {
  return (
    <div
      className={`relative mb-8 flex animate-fadeIn flex-col gap-6 lg:mb-12 lg:flex-row lg:items-end lg:justify-between lg:gap-8 ${className}`}
    >
      <div className="min-w-0 flex-1 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xl sm:h-14 sm:w-14 ${
              dark ? 'border-slate-700 bg-slate-800 shadow-black/20' : 'border-slate-200/60 bg-white shadow-slate-200/50'
            }`}
          >
            <Icon className={`h-6 w-6 sm:h-7 sm:w-7 ${dark ? 'text-indigo-400' : 'text-indigo-600'}`} />
          </div>
          <div className={`hidden h-8 w-1 sm:block ${dark ? 'bg-slate-700' : 'bg-slate-200'}`} />
          <span
            className={`text-xs font-black uppercase tracking-[0.2em] ${dark ? 'text-slate-400' : 'text-slate-400'}`}
          >
            {subtitle}
          </span>
        </div>
        <h1
          className={`text-3xl font-black leading-[1.1] tracking-tighter sm:text-4xl lg:text-5xl xl:text-6xl ${
            dark ? 'text-white' : 'text-slate-950'
          }`}
        >
          {title}
        </h1>
        <p
          className={`max-w-xl text-base font-medium leading-7 sm:text-lg ${
            dark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {description}
        </p>
      </div>
      {children != null && (
        <div className="flex w-full min-w-0 shrink-0 flex-col gap-3 sm:flex-row sm:flex-wrap lg:w-auto lg:max-w-[min(100%,42rem)] lg:justify-end">
          {children}
        </div>
      )}
    </div>
  );
}

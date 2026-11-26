import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="py-6 px-4 sm:px-8 mt-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-200/60">
      <div>IPO Manager · Personal investment records</div>
      <div>All amounts in INR · Dates & times in IST</div>
    </footer>
  );
};

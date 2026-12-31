import React from 'react';
import {BookOpen, Headphones} from 'lucide-react';
import {ReadingBook} from '../../types';
import {categoryGradient} from '../../lib/libraryUtils';
import {SmartImage} from '../visuals';

interface BookCoverProps {
  book: ReadingBook;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BookCoverProps['size']>, string> = {
  xs: 'w-10 h-14 rounded-lg text-[8px]',
  sm: 'w-14 h-20 rounded-xl text-[10px]',
  md: 'w-20 h-28 rounded-xl text-[10px]',
  lg: 'w-28 h-40 rounded-2xl text-xs',
};

export const BookCover: React.FC<BookCoverProps> = ({book, size = 'sm', className = ''}) => {
  const grad = categoryGradient(book.categoryKey);
  const isAudio = book.hasAudio || book.format === 'audiobook';

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-white/15 shadow-[0_6px_18px_-8px_rgba(0,0,0,0.55)] select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {book.coverDataUrl ? (
        <SmartImage
          src={book.coverDataUrl}
          alt={book.title}
          cacheExternal
          className="w-full h-full"
          fallbackLabel={size === 'xs' ? undefined : book.title}
          fallbackIcon={isAudio ? <Headphones className="w-4 h-4 text-[#34D399]" /> : <BookOpen className="w-4 h-4 text-[#34D399]" />}
        />
      ) : (
        <div
          className={`relative w-full h-full bg-gradient-to-br ${grad} p-2 flex flex-col justify-between text-white/95`}
        >
          {/* Subtle spine highlight for authentic editorial look */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-white/20"
          />
          <div className="flex items-center justify-between opacity-80 pl-0.5">
            {isAudio ? <Headphones className="w-3 h-3" /> : <BookOpen className="w-3 h-3" />}
          </div>
          <div className="space-y-0.5 min-w-0 pl-0.5">
            <p className="font-semibold leading-tight line-clamp-3 break-words">{book.title}</p>
            {size !== 'xs' && book.author && (
              <p
                className={`opacity-75 truncate ${
                  size === 'lg' ? 'text-[11px]' : size === 'md' ? 'text-[10px]' : 'text-[9px]'
                }`}
              >
                {book.author}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

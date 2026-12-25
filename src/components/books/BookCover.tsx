import React, {useState} from 'react';
import {BookOpen, Headphones} from 'lucide-react';
import {ReadingBook} from '../../types';
import {categoryGradient} from '../../lib/libraryUtils';

interface BookCoverProps {
  book: ReadingBook;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BookCoverProps['size']>, string> = {
  xs: 'w-10 h-14 rounded-lg text-[8px]',
  sm: 'w-14 h-20 rounded-xl text-[9px]',
  md: 'w-20 h-28 rounded-xl text-[10px]',
  lg: 'w-28 h-40 rounded-2xl text-xs',
};

export const BookCover: React.FC<BookCoverProps> = ({book, size = 'sm', className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const grad = categoryGradient(book.categoryKey);
  const showImage = Boolean(book.coverDataUrl && !imgFailed);

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-white/15 shadow-sm select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={book.coverDataUrl}
          alt={book.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className={`w-full h-full bg-gradient-to-br ${grad} p-2 flex flex-col justify-between text-white/95`}
        >
          <div className="flex items-center justify-between opacity-75">
            {book.hasAudio || book.format === 'audiobook' ? (
              <Headphones className="w-3 h-3" />
            ) : (
              <BookOpen className="w-3 h-3" />
            )}
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold leading-tight line-clamp-3 break-words">{book.title}</p>
            {size !== 'xs' && book.author && (
              <p className="opacity-70 truncate text-[8px]">{book.author}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

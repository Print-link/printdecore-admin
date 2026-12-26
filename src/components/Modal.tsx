import type { ReactNode } from 'react';
import { useVisibleArea } from '../hooks/useVisibleArea';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'default' | 'large';
}

export const Modal = ({ isOpen, onClose, title, children, size = 'default' }: ModalProps) => {
  const area = useVisibleArea(isOpen);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 backdrop-blur-sm pt-6 sm:p-4" style={area} onClick={onClose}>
      <div
        className={`bg-white rounded-t-ios-lg sm:rounded-ios-lg shadow-2xl w-full flex flex-col ${size === 'large' ? 'max-w-2xl' : 'max-w-lg'} max-h-full sm:max-h-[90vh] overflow-hidden animate-[modal-in_0.15s_ease-out]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-ios-gray5 shrink-0">
          <h2 className="text-lg font-semibold text-ios-label">{title}</h2>
          <button
            className="tap w-7 h-7 shrink-0 flex items-center justify-center rounded-full bg-ios-gray6 text-ios-secondary-label hover:bg-ios-gray5 text-base leading-none"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <div className="px-4 sm:px-6 py-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
};

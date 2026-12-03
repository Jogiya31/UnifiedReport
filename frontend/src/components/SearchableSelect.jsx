import { useEffect, useId, useMemo, useRef, useState } from 'react';

export function SearchableSelect({
  ariaLabel: ariaLabelProp,
  'aria-label': ariaLabelAttr,
  className,
  id,
  onChange,
  options,
  placeholder = 'Select an option',
  value,
}) {
  const ariaLabel = ariaLabelProp || ariaLabelAttr || placeholder;
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const listboxId = useId();

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query
      ? options.filter((option) =>
          option.label.toLocaleLowerCase().includes(query)
        )
      : options;
  }, [options, search]);

  const selectedOption = options.find(
    (option) => String(option.value) === String(value)
  );

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const openDropdown = () => {
    const selectedIndex = options.findIndex(
      (option) =>
        String(option.value) === String(value) && !option.disabled
    );
    setSearch('');
    setActiveIndex(Math.max(selectedIndex, 0));
    setIsOpen(true);
  };

  const selectOption = (option) => {
    if (option.disabled) return;
    onChange(option.value);
    setSearch('');
    setIsOpen(false);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, filteredOptions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) selectOption(option);
    }
  };

  return (
    <div className="relative w-full" ref={rootRef}>
      <button
        type="button"
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={isOpen ? () => setIsOpen(false) : openDropdown}
        onKeyDown={(event) => {
          if (
            !isOpen &&
            (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault();
            openDropdown();
          }
        }}
        className={`${className} flex items-center justify-between gap-2 text-left`}
      >
        <span className="truncate">
          {selectedOption?.label ?? placeholder}
        </span>
        <span
          aria-hidden="true"
          className="shrink-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-current"
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 border border-slate-300 bg-white shadow-lg">
          <input
            ref={inputRef}
            type="search"
            aria-label={`Search ${ariaLabel}`}
            placeholder="Search..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            className="w-full h-7 px-2 text-xs text-slate-900 border-b border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 overflow-y-auto py-1"
          >
            {filteredOptions.length === 0 ? (
              <div className="px-2 py-1.5 text-xs text-slate-500">
                No options found
              </div>
            ) : (
              filteredOptions.map((option, index) => (
                <button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={String(option.value) === String(value)}
                  disabled={option.disabled}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                  className={`block w-full truncate px-2 py-1.5 text-left text-xs ${
                    option.disabled
                      ? 'text-slate-400 cursor-not-allowed'
                      : index === activeIndex
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {option.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

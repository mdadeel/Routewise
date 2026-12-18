import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icons'
import { LOCALE_LABELS, useI18n, type Locale } from '../i18n'

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return undefined
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [open])

  return (
    <div className="ctrl-wrap" ref={wrapRef}>
      <button
        type="button"
        className="ctrl-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('lang.label')}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="globe" size={15} />
        <span className="ctrl-btn-label">{LOCALE_LABELS[locale]}</span>
        <Icon name="arrow" size={12} className="ctrl-caret" />
      </button>
      {open && (
        <div className="ctrl-popover" role="dialog" aria-label={t('lang.label')}>
          <div className="ctrl-popover-head">{t('lang.label')}</div>
          <ul role="listbox" aria-label={t('lang.label')}>
            {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
              <li key={code} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={code === locale}
                  className={`ctrl-option ${code === locale ? 'is-active' : ''}`}
                  onClick={() => {
                    setLocale(code)
                    setOpen(false)
                  }}
                >
                  <span>{LOCALE_LABELS[code]}</span>
                  {code === locale && (
                    <Icon name="check" size={14} className="ctrl-check" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

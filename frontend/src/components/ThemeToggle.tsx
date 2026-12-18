import { Icon } from './Icons'
import { useI18n } from '../i18n'
import type { Theme } from '../lib/theme'

interface ThemeToggleProps {
  theme: Theme
  onToggle: () => void
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="ctrl-btn ctrl-btn-icon"
      aria-label={t('theme.toggle')}
      title={t('theme.toggle')}
      onClick={onToggle}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
    </button>
  )
}

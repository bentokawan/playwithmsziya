import { useNavigate } from 'react-router-dom'
import { BlockButton } from '@/components/BlockButton/BlockButton'
import { PageBackdrop } from '@/components/PageBackdrop/PageBackdrop'
import { useT } from '@/i18n/useT'
import { MsZiya } from '@/worlds/characters/MsZiya'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  const t = useT()
  const navigate = useNavigate()
  return (
    <PageBackdrop>
      <main className={styles.page} data-not-found>
        <div className={styles.card}>
          <MsZiya mood="thinking" size={140} />
          <p className={styles.code} aria-hidden="true">
            404
          </p>
          <h1 className="t-title">{t('notFound.title')}</h1>
          <p className={`t-body ${styles.message}`}>{t('notFound.message')}</p>
          <BlockButton
            variant="primary"
            size="choice"
            icon="home"
            label={t('nav.home')}
            onPress={() => navigate('/home', { replace: true })}
          />
        </div>
      </main>
    </PageBackdrop>
  )
}

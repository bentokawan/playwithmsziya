import { useAudio } from '@/app/providers/useAudio';
import { usePreferences } from '@/app/providers/usePreferences';
import { BlockButton } from '@/components/BlockButton/BlockButton';
import { useT } from '@/i18n/useT';
import styles from './WritingInstructions.module.css';

export function WritingInstructions({ hijaiyah = false }: { readonly hijaiyah?: boolean }) {
  const t = useT();
  const audio = useAudio();
  const { prefs } = usePreferences();
  const phrase = hijaiyah ? 'trace-hijaiyah' : 'trace-letters';

  return (
    <div className={styles.instructions}>
      <p>{t(hijaiyah ? 'trace.instructions.hijaiyah' : 'trace.instructions.latin')}</p>
      <BlockButton
        variant="white"
        size="nav"
        icon="listen"
        label={t('trace.listen')}
        onPress={() => void audio.speak({ kind: 'phrase', locale: prefs.locale ?? 'id', key: phrase })}
      />
    </div>
  );
}

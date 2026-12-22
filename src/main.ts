import './ui/styles.css';
import { setLanguage, t } from './config/strings.ts';
import { defaultSettings } from './config/settings.ts';
import { Game } from './core/Game.ts';
import { Loading } from './ui/Loading.ts';

const host = document.getElementById('game')!;
const loading = new Loading(host);
setLanguage(defaultSettings().language);

const supported = (): boolean => document.createElement('canvas').getContext('webgl2') !== null;

if (!supported()) loading.fail(t('noWebgl'));
else
  Game.create(host, (f) => loading.progress(f)).then(
    async (game) => {
      loading.done();
      if (new URLSearchParams(location.search).has('debug')) (await import('./core/debug.ts')).expose(game);
    },
    (e: unknown) => {
      console.error(e);
      loading.fail(t('failed'));
    },
  );

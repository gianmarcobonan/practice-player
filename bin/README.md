# bin/

Binari nativi inclusi nell'app (popolati nella fase di bundling):

- `ffmpeg.exe` — decodifica audio / conversione formati
- `yt-dlp.exe` — download audio da YouTube (all'avvio l'app ne tiene una copia aggiornabile in `data/bin/`)

Questi file vengono copiati accanto all'eseguibile (`resources/bin/`) nella build portable.

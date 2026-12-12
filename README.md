# Sobreviva às Ondas

![Tela inicial](docs/screenshots/menu.png)

Twin-stick shooter 3D cooperativo no navegador: sobreviva a ondas de caranguejos numa ilha tropical, sozinho ou em dupla, com controle DualSense ou teclado e mouse.

| Solo | Em dupla |
| --- | --- |
| ![Partida solo](docs/screenshots/solo.png) | ![Partida em dupla](docs/screenshots/dupla.png) |
| **Resgate do parceiro** | **Chefe (a cada 5 ondas)** |
| ![Resgate](docs/screenshots/resgate.png) | ![Chefe](docs/screenshots/chefe.png) |
| **Bônus** | **Fim de partida** |
| ![Bônus](docs/screenshots/bonus.png) | ![Fim de partida](docs/screenshots/fim.png) |

Abra **`index.html`** no navegador do Mac. O jogo usa WebGL e funciona offline, sem instalação. Para usar um servidor local, execute `python3 -m http.server 8000 --bind 127.0.0.1` nesta pasta e acesse [127.0.0.1:8000](http://127.0.0.1:8000).

Conecte um ou dois DualSense por USB ou Bluetooth e pressione um botão em cada controle. Confira a contagem no canto superior direito. Selecione **1 jogador** ou **2 jogadores**.

| Ação | DualSense | Teclado e mouse |
| --- | --- | --- |
| Escolher e confirmar | Direcional e X | Setas e Enter ou clique |
| Mover | Analógico esquerdo | WASD |
| Mirar e disparar | Incline o analógico direito | Aponte e segure o clique esquerdo |
| Atirar no inimigo mais próximo | Segure R2 | Segure Espaço |
| Esquivar | X ou L1 | Shift esquerdo ou clique direito |
| Pausar e continuar | Options | Esc ou P |

**Em dupla**, cada controle comanda um jogador. Se houver apenas um, ele fica com J2 e J1 usa teclado e mouse. Sem controles, J2 usa as setas para mover, Shift direito para atirar e `/` para esquivar. Para reviver o parceiro, fique no círculo vermelho por 1,5 s sem tomar dano. A partida termina quando todos caem.

**Dicas** — A mira manual dispara mais rápido. Encadeie eliminações para multiplicar os pontos. Colete a cruz para recuperar vida, o raio para acelerar os disparos e as três bolhas para tiro triplo. A barra sob os corações mostra a recarga da esquiva. Use M para silenciar.

**Limitações** — Testado com controles simulados, sem DualSense físico. O reconhecimento e a vibração dependem do navegador e do mapeamento padrão. Se o áudio estiver bloqueado, clique na página ou pressione uma tecla. O recorde fica no armazenamento local quando disponível.

**Testes** — Com Playwright para Python e Chromium instalados, execute `python3 tests/play.py` e `python3 tests/rounds.py`. As [capturas](docs/screenshots/) incluem [menu](docs/screenshots/menu.png), [resgate](docs/screenshots/resgate.png) e [chefe](docs/screenshots/chefe.png).

Three.js r160 e fontes Lilita One, Luckiest Guy e Nunito estão incluídos com as respectivas licenças em `vendor/` e `assets/`.

## Mais capturas

| Menu em dupla | Pausa |
| --- | --- |
| ![Menu em dupla](docs/screenshots/menu-dupla.png) | ![Pausa](docs/screenshots/pausa.png) |

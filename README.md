# Usim Fácil Controle

App instalável (PWA), sem servidor e sem custo. Tudo roda no aparelho.

- **Etiquetas:** lê código de barras (Code 128, GS1-128, Code 39/93, EAN/UPC, ITF, Codabar, DataBar) e QR Code, Data Matrix, PDF417 e Aztec, ao vivo ou por foto. Grava GPS, data, hora e foto e separa os dados em colunas padronizadas (editáveis em Configurações).
- **Manuscritas:** foto ou PDF de uma tabela escrita à mão vira Excel. As células em dúvida ficam em amarelo até a conferência.
- **Envio:** WhatsApp ou e-mail (.xlsx, ou .zip com a planilha e as fotos).

Única chamada externa: OpenStreetMap (Nominatim), que recebe só as coordenadas para devolver o endereço.

Ao publicar, troque `VERSION` em `sw.js`. Se trocar algo em `modelos/` ou `vendor/`, troque também `PESADOS`.

## Componentes de terceiros
- zxing-wasm 3.1.9 (MIT) / zxing-cpp (Apache 2.0)
- onnxruntime-web 1.31.1 (MIT)
- PP-OCRv6 small rec e tiny det, PaddleOCR (Apache 2.0). `leitor.onnx` teve a camada final reduzida aos caracteres latinos.
- pdf.js (Apache 2.0); fonte Plus Jakarta Sans (OFL)

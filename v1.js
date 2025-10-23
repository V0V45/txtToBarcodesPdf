import fs from 'fs';
import readline from 'readline';
import bwipjs from 'bwip-js';
import PDFDocument from 'pdfkit';

// Входной и выходной файлы
const inputFile = 'orig.txt';
const outputFile = 'barcodes.pdf';

// Основная функция генерации PDF с штрих-кодами
async function generatePDF() {
  const doc = new PDFDocument({ autoFirstPage: false }); // создание документа
  const pdfStream = fs.createWriteStream(outputFile); // поток записи в файл
  doc.pipe(pdfStream); // подключение потока к документу

  // Читаем строки из файла
  const lines = []; // массив для хранения строк
  const rl = readline.createInterface({
    // интерфейс для построчного чтения
    input: fs.createReadStream(inputFile), // открытие файла для чтения
    crlfDelay: Infinity, // поддержка всех видов окончаний строк (Windows и Linux)
  });
  for await (const line of rl) {
    // асинхронное чтение строк
    const trimmed = line.trim(); // убираем пробелы
    if (trimmed) lines.push(trimmed); // добавляем непустые строки в массив
  }
  console.log(`Прочитано ${lines.length} строк из "${inputFile}"`);

  // Параметры страницы
  const pageWidth = 595.28; // ширина A4 в пунктах
  const margin = 50; // отступы
  const barcodeWidth = pageWidth - margin * 4; // ширина штрих-кода с учётом отступов
  const barcodeHeight = 90; // фиксированная высота штрих-кода
  const spaceBetween = 30; // расстояние между штрих-кодами
  const barcodesPerPage = 6; // количество штрих-кодов на странице

  let y = margin; // вертикальная позиция (верхний левый угол страницы)
  let countOnPage = 0; // счётчик штрих-кодов на текущей странице

  for (const text of lines) {
    // генерация PNG штрих-кода
    const png = await bwipjs.toBuffer({
      bcid: 'code128',
      text,
      scale: 3,
      height: 15,
    });

    // добавляем новую страницу, если нужно
    if (countOnPage === 0) {
      doc.addPage({ size: 'A4', margin });
      y = margin;
    }
    const imageX = (pageWidth - barcodeWidth) / 2;

    doc.image(png, imageX, y, {
      width: barcodeWidth,
      height: barcodeHeight,
    });

    doc
      .font('Helvetica')
      .fontSize(16)
      .text(text, margin, y + barcodeHeight + 5, {
        align: 'center',
      });

    y += barcodeHeight + spaceBetween; // после вставки увеличиваем позицию
    countOnPage++; // увеличиваем счётчик штрих-кодов на странице

    // сбрасываем счётчик и позицию, если страница заполнена
    if (countOnPage >= barcodesPerPage) {
      countOnPage = 0;
    }

    console.log(`Добавлен штрих-код: ${text}`);
  }

  // Закрываем PDF
  doc.end(); // завершение документа
  await new Promise((resolve) => pdfStream.on('finish', resolve)); // ожидание завершения записи
  console.log(`Все штрих-коды сохранены в "${outputFile}"`);
}

generatePDF().catch((err) => console.error('Ошибка:', err));

import fs from 'fs';
import readline from 'readline';
import bwipjs from 'bwip-js';
import PDFDocument from 'pdfkit';

// Входной и выходной файлы
const inputFile = 'orig.txt';
const outputFile = 'barcodes.pdf';

// Функция конвертации мм в пункты
const mmToPt = (mm) => (mm * 72) / 25.4;

// Основная функция генерации PDF с штрих-кодами
async function generatePDF() {
  const doc = new PDFDocument({ autoFirstPage: false }); // создание документа
  const pdfStream = fs.createWriteStream(outputFile); // поток записи в файл
  doc.pipe(pdfStream); // подключение потока к документу

  // --- Читаем входные данные ---
  const lines = []; // массив для хранения строк
  const rl = readline.createInterface({ // интерфейс для построчного чтения
    input: fs.createReadStream(inputFile), // открытие файла для чтения
    crlfDelay: Infinity, // поддержка всех видов окончаний строк (Windows и Linux)
  });
  // асинхронное чтение строк
  for await (const line of rl) {
    const trimmed = line.trim(); // убираем пробелы
    if (trimmed) lines.push(trimmed); // добавляем непустые строки в массив
  }
  console.log(`Прочитано ${lines.length} строк из "${inputFile}"`);

  // --- Параметры страницы ---
  const pageWidth = 595.28; // ширина А4
  const pageHeight = 841.89; // высота А4
  const margin = 40; // отступы
  
  // --- Размеры штрих-кода ---
  const barcodeWidth = mmToPt(80); // ширина
  const barcodeHeight = mmToPt(30); // высота
  const blockHeight = mmToPt(45); // высота блока вместе с текстом
  const textGap = 5; // отступ текста

  const columns = 2; // кол-во колонок
  const rows = 6; // кол-во строк
  const barcodesPerPage = columns * rows; // кол-во штрих-кодов на странице

  // --- Расчёт отступов ---
  const availableWidth = pageWidth - margin * 2; // ширина страницы без отступов
  const availableHeight = pageHeight - margin * 2; // высота страницы без отступов
  const totalBarcodeWidth = columns * barcodeWidth; // общая ширина штрих-кодов
  const totalBarcodeHeight = rows * blockHeight; // общая высота штрих-кодов

  const horizontalGap = (availableWidth - totalBarcodeWidth) / (columns - 1); // расстояние между штрих-кодами по горизонтали
  const verticalGap = (availableHeight - totalBarcodeHeight) / (rows - 1); // расстояние между штрих-кодами по вертикали
  // здесь -1 потому что отступов между элементами на 1 меньше, чем самих элементов (6 штрих-кодов - 5 отступов)

  let countOnPage = 0; // текущий счетчик сколько ШК на странице

  // --- Генерация штрих-кодов ---
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i]; // текущая строка текста

    // Генерация PNG штрих-кода
    const png = await bwipjs.toBuffer({
      bcid: 'code128',
      text,
      scale: 3,
      height: 15,
      includetext: false,
    });

    // Добавляем страницу при необходимости
    if (countOnPage % barcodesPerPage === 0) { // когда countOnPage кратен barcodesPerPage, начинаем новую страницу
      doc.addPage({ size: 'A4', margin });
    }

    // Расчет позиции штрих-кода на странице
    const indexOnPage = countOnPage % barcodesPerPage; // позиция на текущей странице, % нужен для сброса счётчика на новой странице
    const col = indexOnPage % columns; // номер колонки
    const row = Math.floor(indexOnPage / columns); // номер строки

    const x = margin + col * (barcodeWidth + horizontalGap); // координата X есть отступ + номер колонки * (ширина штрих-кода + горизонтальный отступ)
    const y = margin + row * (blockHeight + verticalGap); // координата Y есть отступ + номер строки * (высота блока + вертикальный отступ)

    // Рисуем штрих-код
    doc.image(png, x, y, {
      width: barcodeWidth,
      height: barcodeHeight,
    });

    // Подпись под штрих-кодом
    doc
      .font('Helvetica')
      .fontSize(18)
      .text(text, x, y + barcodeHeight + textGap, {
        width: barcodeWidth,
        align: 'center',
      });

    countOnPage++; // увеличиваем счётчик штрих-кодов на странице
    console.log(`Добавлен штрих-код: ${text}`);
  }

  doc.end(); // завершение документа
  await new Promise((resolve) => pdfStream.on('finish', resolve)); // ожидание завершения записи
  console.log(`Все штрих-коды сохранены в "${outputFile}"`);
}

generatePDF().catch((err) => console.error('Ошибка:', err));

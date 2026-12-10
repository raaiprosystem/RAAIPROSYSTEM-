export async function краткийИтог(проверка) {
  let причина;
  try {
    причина = await проверка();
  } catch (ошибка) {
    причина = ошибка?.code === 'ERR_ASSERTION'
      ? ошибка.message
      : ошибка?.code || ошибка?.name || 'Ошибка проверки';
  }
  if (!причина) {
    process.stdout.write('OK\n');
    return;
  }
  const строка = String(причина).split(/\r?\n/, 1)[0].slice(0, 160);
  process.stderr.write('FAIL ' + строка + '\n');
  process.exitCode = 1;
}

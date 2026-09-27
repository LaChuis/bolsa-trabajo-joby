async function test() {
  const res = await fetch('http://localhost:3000/perfil-publico-empresa/IQ5');
  const text = await res.text();
  console.log('STATUS:', res.status);
  const idx = text.indexOf('Digest:');
  if (idx !== -1) {
    console.log(text.slice(idx - 200, idx + 400));
  } else {
    const errorMatch = text.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    console.log('Header:', errorMatch ? errorMatch[1] : 'no h2');
    console.log(text.slice(0, 800));
  }
}
test().catch(console.error);

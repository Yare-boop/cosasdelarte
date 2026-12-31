import { put, list, del } from '@vercel/blob';

const SECCIONES = ['flores','unicornios','felinos','mini','pinturas','artesanias','grafito'];
const permitido = r => !!process.env.CLAVE && r.headers.get('x-clave') === encodeURIComponent(process.env.CLAVE);
const no = (error, status) => Response.json({ error }, { status });

export async function GET() {
  let blobs = [], cursor;
  do {
    const r = await list({ prefix: 'galeria/', cursor });
    blobs.push(...r.blobs); cursor = r.cursor;
  } while (cursor);
  blobs.sort((a, b) => a.pathname.localeCompare(b.pathname));
  return Response.json(blobs.map(b => {
    const [, sec, nombre] = b.pathname.split('/');
    const titulo = Buffer.from(nombre.split('~')[1] || '', 'base64url').toString();
    const id = sec === '_books' ? 'b' + nombre.split('~')[0] : undefined;
    return { sec, id, url: b.url, titulo };
  }));
}

export async function POST(request) {
  if (!permitido(request)) return no('Clave incorrecta', 401);
  const q = new URL(request.url).searchParams;
  const book = (q.get('book') || '').trim().slice(0, 40);
  if (book) {
    await put(`galeria/_books/${Date.now()}~${Buffer.from(book).toString('base64url')}~.txt`, book,
      { access: 'public', contentType: 'text/plain', addRandomSuffix: true });
    return Response.json({ ok: true });
  }
  const sec = q.get('sec');
  if (!SECCIONES.includes(sec) && !/^b\d+$/.test(sec || '')) return no('Sección desconocida', 400);
  const titulo = Buffer.from((q.get('titulo') || '').slice(0, 60)).toString('base64url');
  await put(`galeria/${sec}/${Date.now()}~${titulo}~.jpg`, await request.arrayBuffer(),
    { access: 'public', contentType: 'image/jpeg', addRandomSuffix: true });
  return Response.json({ ok: true });
}

export async function DELETE(request) {
  if (!permitido(request)) return no('Clave incorrecta', 401);
  await del(new URL(request.url).searchParams.get('url'));
  return Response.json({ ok: true });
}

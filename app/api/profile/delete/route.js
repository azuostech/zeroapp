import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/src/lib/supabase/server';
import { getServiceSupabase } from '@/src/lib/supabase/service';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const confirmacao = typeof body?.confirmacao === 'string' ? body.confirmacao.trim() : '';
  if (confirmacao !== 'EXCLUIR') {
    return NextResponse.json({ error: 'confirmacao_invalida' }, { status: 400 });
  }

  const supabase = await createServerSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const service = getServiceSupabase();
  const { error } = await service.auth.admin.deleteUser(user.id);

  if (error) {
    return NextResponse.json({ error: 'nao_foi_possivel_excluir' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

// 화면에만 쓰는 문구. 사건 내용은 data/case.json에 있다.
export const PLACE_MOOD: Record<string, string> = {
  study: '복도 끝 서재. 장작이 지나치게 타고 있어 숨이 막힐 만큼 덥다.',
  theater: '여든 석짜리 소극장. 막은 내려져 있고, 뒤쪽 통로에 카메라 삼각대가 서 있다.',
  dressing: '둥근 전구가 두른 거울. 가면 받침대가 비어 있다.',
  bar: '주방과 창 하나로 이어진 작은 바. 카운터에 장부가 펼쳐져 있다.',
  no_room: '자로 잰 듯 정리된 방. 침대 위에 검은 왕진 가방이 열려 있다.',
  han_room: '카드와 은화가 놓인 책상. 끈으로 묶은 누런 종이 뭉치.',
  lobby: '옛 매표소를 고친 프런트. 벽에 연도순으로 공연 포스터가 걸려 있다.',
};

export const KIND_NOTE: Record<string, string> = {
  wrong: '틀렸다',
  near: '아깝다',
  deflect: '보류',
};

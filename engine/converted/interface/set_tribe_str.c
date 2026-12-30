#include "../original.h"

// 004b00d0
void set_tribe_str(T_tribe *tribe,wchar16 *param_2)

{
  int iVar1;
  char cVar2;

  iVar1 = (char)tribe->field_0xc5d * 0xae;
  *(uint *)(&tribe->field_0x67f + iVar1) = frame_counter;
  *(short *)(&tribe->field_0x67b + iVar1) = (short)frames_last_second << 2;
  _wcscpy((wchar_t *)(&tribe->field_0x683 + iVar1),param_2);
  cVar2 = tribe->field_0xc5d + '\x01';
  tribe->field_0xc5d = cVar2;
  if ('\x02' < cVar2) {
    tribe->field_0xc5d = 0;
  }
  return;
}

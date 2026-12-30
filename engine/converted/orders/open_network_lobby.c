#include "../original.h"

// 00499800
/* Reset player names and start the network lobby */

void open_network_lobby(void)

{
  int iVar1;
  undefined4 *puVar2;
  undefined4 local_4;

  local_4 = 0;
  DAT_008956aa = 0;
  _swprintf((wchar_t *)&DAT_008957b9,(wchar_t *)&DAT_005ca418);
  _swprintf((wchar_t *)&DAT_008957f9,(wchar_t *)landscape_string_src_1);
  DAT_00894cf5 = 0;
  player_tribe = 0;
  puVar2 = &DAT_00894e2a;
  for (iVar1 = 0x20; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  puVar2 = &DAT_00894eaa;
  for (iVar1 = 0x80; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  iVar1 = FUN_00413db0(&local_4,&DAT_008957b9,&DAT_008957f9);
  if (iVar1 != 0) {
    DAT_008956aa = 1;
    DAT_00894cf5 = local_4;
    player_tribe = (sbyte)local_4;
  }
  return;
}

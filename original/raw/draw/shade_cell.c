#include "../original.h"

// 004be230
void shade_cell(ushort param_1)

{
  int iVar1;
  uint uVar2;
  int iVar3;
  uint uVar4;
  undefined2 local_2;

  uVar2 = (param_1 & 0xfe) * 2 | param_1 & 0xfe00;
  iVar3 = (int)(&game_state.cells[0].height)[uVar2 * 2];
  iVar1 = uVar2 * 4;
  PART(local_2,1,1) = (char)(param_1 >> 8);
  local_2 = CONCAT11(PART(local_2,1,1),(char)param_1 + '\x02');
  uVar4 = (uint)local_2;
  uVar2 = (uint)local_2;
  local_2 = CONCAT11(PART(local_2,1,1) + '\x02',(char)param_1);
  iVar3 = ((int)game_state.sun_direction[2] +
          (((&game_state.cells[0].height)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] - iVar3) *
           (int)game_state.sun_direction[1] -
          (int)game_state.sun_direction[0] *
          (iVar3 - (&game_state.cells[0].height)[((uVar2 & 0xfe) * 2 | uVar4 & 0xfe00) * 2]))) /
          0x15e + (((&game_state.cells[0].object_shadow)[iVar1] & 0xf) + 8) * 0x10;
  if (iVar3 < 0) {
    (&game_state.cells[0].darkness)[iVar1] = 0;
    return;
  }
  if (0xff < iVar3) {
    iVar3 = 0xff;
  }
  (&game_state.cells[0].darkness)[iVar1] = (byte)iVar3;
  return;
}

#include "../original.h"

// 00513570
/* Cool one hot cell; it burns what stands on it */

void step_hot_ground(T_object *param_1)

{
  int iVar1;
  ushort uVar2;
  int iVar3;
  undefined2 unaff_retaddr;
  ushort uStack_2;

  uVar2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  uStack_2 = uVar2 & 0xfefe;
  iVar1 = ((uStack_2 & 0xfe) * 2 | uStack_2 & 0xfe00) * 4;
  if ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 3) & 4) != 0) {
    iVar3 = (&game_state.cells[0].cliff)[iVar1] - 2;
    if (iVar3 < 0x7f) {
      iVar3 = 0x7f;
      remove_object(param_1);
    }
    (&game_state.cells[0].cliff)[iVar1] = (byte)iVar3;
  }
  queue_terrain_update(CONCAT22(unaff_retaddr,uVar2) & 0xfffffefe,1,1);
  if (0x9f < (&game_state.cells[0].cliff)[iVar1]) {
    notify_terrain_objects(2,CONCAT22(unaff_retaddr,uVar2) & 0xfffffefe,0,param_1->tribe);
  }
  return;
}

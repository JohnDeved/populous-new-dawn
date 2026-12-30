#include "../original.h"

// 0040b230
/* Lock the ground corners of a destroyed building and make smoke */

void mark_ruined_ground(T_building *param_1)

{
  uint uVar1;
  T_object *poVar2;
  ushort extraout_var;
  uint uVar3;
  ushort uVar4;
  int iVar5;
  int *piVar6;
  struct __attribute__((packed)) { int local_324; int local_320[200]; } frame_324;

  if ((param_1->tribe == player_tribe) && (param_1->model != 0x13)) {
    show_hint(0x4000,0x253);
  }
  list_level_corners((ushort)*(byte *)((int)&param_1->training_timer + 1),
                     *(ushort *)&param_1->field_0x68,(int)frame_324.local_320,&frame_324.local_324);
  iVar5 = 0;
  if (0 < frame_324.local_324) {
    piVar6 = frame_324.local_320;
    do {
      iVar5 = iVar5 + 1;
      *(undefined1 *)(*piVar6 + 10) = 0x7f;
      *(uint *)*piVar6 = *(uint *)*piVar6 | 0x4000000;
      piVar6 = piVar6 + 2;
    } while (iVar5 < frame_324.local_324);
  }
  poVar2 = create_damage_smoke(param_1);
  uVar4 = extraout_var;
  if (poVar2 != (T_object *)0x0) {
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    uVar1 = uVar3 >> 0xd;
    uVar3 = uVar3 * 0x80000;
    game_state.random = uVar1 | uVar3;
    uVar1 = uVar1 & 0xffff00ff;
    uVar4 = (ushort)(uVar1 >> 0x10) | (ushort)(uVar3 >> 0x10);
    *(short *)&poVar2->field_0x6c = (short)uVar1 + (short)dme_restore_time;
  }
  add_burnt_ground(1,CONCAT22(uVar4,*(undefined2 *)&param_1->field_0x68),
                   *(undefined1 *)((int)&param_1->training_timer + 1),0);
  return;
}

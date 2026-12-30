#include "../original.h"

// 0051e4b0
/* Test whether a cell and the ground around a position leave room for a fight */

bool valid_fight_site(T_person *param_1,undefined4 *param_2,char param_3)

{
  T_person *ppVar1;
  bool bVar2;
  char cVar3;
  uint uVar4;
  ushort angle;
  int iVar5;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar2 = true;
  frame_8.local_8.x = CONCAT11((char)((ushort)*(undefined2 *)((int)param_2 + 2) >> 8),
                       (char)((ushort)*(undefined2 *)param_2 >> 8));
  uVar4 = (frame_8.local_8.x & 0xfe) * 2 | frame_8.local_8.x & 0xfe00;
  if ((((&game_state.cells[0].flags)[uVar4] & 0x206) == 0) &&
     ((terrain_categories[(&game_state.cells[0].category)[uVar4 * 4] & 0xf].kind & 0x3c) == 0)) {
    if (param_3 != '\0') {
      for (ppVar1 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]];
          ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)object_by_id[ppVar1->cell_next]) {
        if (!bVar2) {
          return bVar2;
        }
        if (((ppVar1->class == 10) && (ppVar1->model == 8)) && (ppVar1 != param_1)) {
          bVar2 = false;
        }
      }
    }
    if (bVar2 != false) {
      iVar5 = 0;
      angle = param_1->angle;
      while (bVar2 != false) {
        frame_8.local_8.height = *(short *)(param_2 + 1);
        PART(frame_8.local_8,0,4) = *param_2;
        move_by_angle(&frame_8.local_8,angle,0xb4);
        cVar3 = person_step_collision(param_1,&frame_8.local_8);
        if (cVar3 != '\0') {
          bVar2 = false;
        }
        iVar5 = iVar5 + 1;
        angle = angle + 0x200 & 0x7ff;
        if (3 < iVar5) {
          return bVar2;
        }
      }
    }
  }
  return false;
}

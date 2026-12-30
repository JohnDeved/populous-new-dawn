#include "../original.h"

// 00451720
/* Pick the next eligible HUD follower from nearby priority bands or globally */

T_person * next_follower(int param_1,uint param_2,int param_3,undefined4 *param_4)

{
  undefined4 uVar1;
  char cVar2;
  T_person *ppVar3;
  int iVar4;
  int iVar5;
  T_person *local_1c;
  struct __attribute__((packed)) { short local_14; short local_12; int local_10; undefined4 local_c; undefined2 local_8; char gap_4[2]; uint local_4; } frame_14;

  local_1c = (T_person *)0x0;
  if (param_3 != 0) {
    ppVar3 = (T_person *)nearest_person_by_task(param_1,param_2,param_3,param_4,0,0);
    return ppVar3;
  }
  frame_14.local_4 = (uint)((game_state.tribes[param_1].flags & 0x80) == 0);
  frame_14.local_10 = isqrt(0x2400000);
  uVar1 = *param_4;
  frame_14.local_8 = *(undefined2 *)(param_4 + 1);
  PART(frame_14.local_c,0,2) = (ushort)uVar1;
  iVar5 = 0;
  frame_14.local_14 = ((ushort)frame_14.local_c & 0xfe00) + 0x100;
  PART(frame_14.local_c,2,2) = (ushort)((uint)uVar1 >> 0x10);
  frame_14.local_12 = (PART(frame_14.local_c,2,2) & 0xfe00) + 0x100;
  frame_14.local_c = uVar1;
  while( true ) {
    for (ppVar3 = game_state.tribes[param_1].people; ppVar3 != (T_person *)0x0;
        ppVar3 = (T_person *)ppVar3->next_in_list) {
      cVar2 = person_selectable(ppVar3,0);
      if ((((cVar2 != '\0') && (ppVar3->model != 7)) &&
          ((param_2 == 0 || (ppVar3->model == param_2)))) &&
         ((((ppVar3->assignment & 0x7000) >> 0xc == (ushort)(byte)(&DAT_0059cd94)[iVar5] &&
           (classify_follower_task(ppVar3), (ppVar3->selection_flags & 0x80) == 0)) &&
          (iVar4 = calc_distance_toroidal(&frame_14.local_14,(short *)&ppVar3->x), iVar4 < frame_14.local_10)))) {
        local_1c = ppVar3;
        frame_14.local_10 = iVar4;
      }
    }
    if (local_1c != (T_person *)0x0) break;
    iVar5 = iVar5 + 1;
    if (6 < iVar5) {
      if (frame_14.local_4 == 0) {
        return (T_person *)0x0;
      }
      ppVar3 = (T_person *)nearest_person_by_task(param_1,param_2,0,param_4,0,0);
      return ppVar3;
    }
  }
  return local_1c;
}

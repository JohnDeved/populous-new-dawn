#include "../original.h"

// 00504590
/* Open an info panel that is at full size at once */

void open_held_info_panel(T_building *param_1,char param_2)

{
  T_building *pbVar1;
  char cVar2;
  ushort uVar3;
  int iVar4;
  T_building *pbVar5;
  ushort place_4[2];

  if ((param_1->class == 2) && (param_1->state == 1)) {
    param_1 = (T_building *)object_by_id[(short)param_1->plan];
  }
  if (((param_2 == '\0') && (param_1->class == 1)) && ((param_1->flags2 & 0x800000) != 0)) {
    place_4[1] = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
    pbVar5 = (T_building *)0x0;
    uVar3 = (&game_state.cells[0].building)[((place_4[1] & 0xfe) * 2 | place_4[1] & 0xfe00) * 2] & 0x3ff;
    if (((uVar3 != 0) && (pbVar1 = (T_building *)object_by_id[uVar3], (pbVar1->flags2 & 1) == 0)) &&
       (pbVar1->class != 0)) {
      pbVar5 = pbVar1;
    }
    if (pbVar5 != (T_building *)0x0) {
      param_1 = pbVar5;
    }
  }
  cVar2 = open_info_panel(param_1,place_4);
  if (cVar2 != '\0') {
    iVar4 = (int)(short)place_4[0];
    info_panels[iVar4].phase = 1;
    info_panels[iVar4].frames_left = info_panels[iVar4].stay_frames;
  }
  return;
}

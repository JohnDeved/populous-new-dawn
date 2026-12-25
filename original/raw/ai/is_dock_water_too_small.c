#include "../original.h"

// 004f6b50
/* Under 100 connected water cells in front of a Boat House site */

undefined4 is_dock_water_too_small(undefined2 param_1,int param_2,int param_3)

{
  bool bVar1;
  byte *pbVar2;
  undefined4 uVar3;
  int iVar4;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; undefined1 local_320[4]; undefined4 uStack_31c; char tail[792]; } frame_324;

  iVar4 = (int)objs0_mem[unit_type_array_building[param_3].first_model].shapes[param_2];
  local_326 = (char)param_1;
  cStack_325 = (char)((ushort)param_1 >> 8);
  shape_cells(iVar4,CONCAT22(frame_324.uStack_324,
                             CONCAT11(cStack_325 - shapes[iVar4].origin_y,
                                      local_326 - shapes[iVar4].origin_x)),frame_324.local_320,&frame_324.uStack_324);
  iVar4 = 0;
  bVar1 = false;
  if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
    pbVar2 = (byte *)((int)&frame_324.uStack_31c + 2);
    do {
      if ((*pbVar2 & 0x10) != 0) {
        bVar1 = true;
        break;
      }
      pbVar2 = pbVar2 + 8;
      iVar4 = iVar4 + 1;
    } while (iVar4 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
  }
  if (bVar1) {
    iVar4 = count_connected_water((&frame_324.uStack_31c)[iVar4 * 2],100);
    uVar3 = 0;
    if (iVar4 < 100) {
      return 1;
    }
  }
  else {
    uVar3 = 1;
  }
  return uVar3;
}

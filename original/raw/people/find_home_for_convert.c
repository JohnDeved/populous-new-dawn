#include "../original.h"

// 004d9f00
/* Nearest tower of the tribe, else the start point. False when closer than 16 cells */

bool find_home_for_convert(T_object *object,short *param_2)

{
  sbyte sVar1;
  T_building *pbVar2;
  ushort uVar3;
  undefined1 uVar4;
  undefined1 uVar5;
  int iVar6;
  ushort uVar7;
  T_building *pbVar8;
  int iVar9;
  undefined1 uStack_8;
  byte bStack_7;
  undefined2 uStack_6;
  undefined2 local_4;
  undefined2 local_2;

  pbVar8 = (T_building *)0x0;
  sVar1 = object->tribe;
  uStack_8 = 0;
  bStack_7 = 0;
  uStack_6 = 0;
  uVar4 = (undefined1)(object->x >> 8);
  uVar5 = (undefined1)(object->y >> 8);
  if (game_state.tribes[sVar1].completed_buildings_by_model[4] != 0) {
    iVar9 = 0xfffffff;
    for (pbVar2 = game_state.tribes[sVar1].buildings; pbVar2 != (T_building *)0x0;
        pbVar2 = (T_building *)pbVar2->next_in_list) {
      if ((pbVar2->model == 4) &&
         (iVar6 = cell_distance_squared
                            (CONCAT11(uVar5,uVar4) & 0xfefe,
                             CONCAT13(uVar5,CONCAT12(uVar4,CONCAT11((char)(pbVar2->y >> 8),
                                                                    (char)(pbVar2->x >> 8)))) &
                             0xfefefefe), iVar6 < iVar9)) {
        pbVar8 = pbVar2;
        iVar9 = iVar6;
      }
    }
    if (pbVar8 != (T_building *)0x0) {
      uStack_8 = SUB41(pbVar8,0);
      bStack_7 = (byte)((uint)pbVar8 >> 8);
      uStack_6 = (undefined2)((uint)pbVar8 >> 0x10);
    }
  }
  if (CONCAT22(uStack_6,CONCAT11(bStack_7,uStack_8)) == 0) {
    uVar3 = CONCAT11((char)(game_state.tribes[sVar1].start_y >> 8),
                     (char)(game_state.tribes[sVar1].start_x >> 8));
  }
  else {
    building_outside_point((T_building *)CONCAT22(uStack_6,CONCAT11(bStack_7,uStack_8)),&local_4);
    uVar3 = CONCAT11(PART(local_2,1,1),PART(local_4,1,1));
  }
  uVar7 = uVar3 & 0xfefe;
  uStack_8 = (undefined1)uVar7;
  bStack_7 = (byte)(uVar7 >> 8);
  iVar9 = cell_distance_squared
                    (CONCAT13(bStack_7,CONCAT12(uStack_8,CONCAT11(uVar5,uVar4))) & 0xfffffefe,
                     CONCAT22(uStack_6,uVar3) & 0xfffffefe);
  if (0xff < iVar9) {
    *param_2 = uVar7 << 8;
    param_2[1] = (ushort)bStack_7 << 8;
  }
  return 0xff < iVar9;
}

#include "../original.h"

// 0051c110
/* Choose where to walk for an attack: the area, the target or a building's door */

char find_combat_approach_point(T_object *object,byte *param_2,short *param_3)

{
  ushort uVar1;
  T_object *poVar2;
  bool bVar3;
  char cVar4;
  int iVar5;
  byte index;
  char cVar6;
  byte bVar7;
  int iVar8;
  int iVar9;
  T_building *building;
  T_object *object_00;
  char local_f;
  ushort local_e;
  char cStack_a;
  char cStack_9;
  struct __attribute__((packed)) { byte bStack_8; byte bStack_7; undefined2 uStack_6; uint local_4; } frame_8;

  bVar3 = false;
  local_f = '\x01';
  if ((order_types[*param_2].flags & 0x800) == 0) {
    object_00 = (T_object *)0x0;
    if (((*(ushort *)(param_2 + 6) != 0) &&
        (poVar2 = object_by_id[*(ushort *)(param_2 + 6)], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      object_00 = poVar2;
    }
    if (object_00 == (T_object *)0x0) {
      uVar1 = object->y;
      param_3[0] = object->x;
      param_3[1] = uVar1;
    }
    else {
      building = (T_building *)building_at_person(object_00,'\0');
      if (building == (T_building *)0x0) {
        uVar1 = object_00->y;
        param_3[0] = object_00->x;
        param_3[1] = uVar1;
      }
      else {
        local_f = '\x02';
        building_outside_point(building,param_3);
      }
    }
  }
  else {
    frame_8.bStack_8 = (byte)*(undefined2 *)(param_2 + 6);
    frame_8.bStack_7 = (byte)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
    *param_3 = ((frame_8.bStack_8 & 0xfe) + 1) * 0x100;
    param_3[1] = ((frame_8.bStack_7 & 0xfe) + 1) * 0x100;
    cStack_a = (char)*(undefined2 *)(param_2 + 6);
    cStack_9 = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
    cStack_a = cStack_a - param_2[8];
    iVar9 = param_2[8] + 1;
    frame_8.bStack_8 = (byte)iVar9;
    frame_8.bStack_7 = (byte)((uint)iVar9 >> 8);
    frame_8.uStack_6 = 0;
    cStack_9 = cStack_9 - param_2[9];
    cVar6 = cStack_9;
    for (iVar8 = param_2[9] + 1; iVar8 != 0; iVar8 = iVar8 + -1) {
      cVar4 = cStack_a;
      iVar5 = iVar9;
      if (bVar3) goto LAB_0051c20c;
      while ((iVar5 != 0 && (!bVar3))) {
        if ((*(byte *)((int)&game_state.cells[0].flags +
                      ((CONCAT11(cVar6,cVar4) & 0xfe) * 2 | CONCAT11(cVar6,cVar4) & 0xfe00) * 4 + 1)
            & 2) == 0) {
          bVar3 = true;
        }
        cVar4 = cVar4 + '\x02';
        iVar5 = iVar5 + -1;
      }
      cVar6 = cVar6 + '\x02';
    }
    if (bVar3) {
LAB_0051c20c:
      uVar1 = *(ushort *)(param_2 + 6);
      cStack_a = (char)uVar1;
      cStack_9 = (char)(uVar1 >> 8);
      PART(game_state,755280,4) = object;
      PART(game_state,755258,2) = SUB42(steep_walk_limit,0);
      iVar9 = path_cell_blocked(uVar1);
      if ((iVar9 != 0) && (index = start_cell_search('\x02',0,0,0x10), index != 0)) {
        local_f = '\0';
        do {
          cVar6 = next_search_cell(index,(uint *)&frame_8.bStack_8,&frame_8.local_4);
          if (cVar6 == '\0') break;
          bVar7 = frame_8.bStack_8 * '\x02' + cStack_a;
          cVar6 = (char)frame_8.local_4 * '\x02' + cStack_9;
          iVar9 = path_cell_blocked(CONCAT11(cVar6,bVar7));
          if (iVar9 == 0) {
            local_f = '\x01';
            local_e = CONCAT11(cVar6,bVar7) & 0xfefe;
            *param_3 = ((bVar7 & 0xfe) + 1) * 0x100;
            param_3[1] = ((local_e >> 8) + 1) * 0x100;
          }
        } while (local_f == '\0');
        end_cell_search(index);
      }
    }
    else {
      local_f = '\x02';
      building_outside_point
                ((T_building *)
                 object_by_id
                 [(&game_state.cells[0].building)
                  [((CONCAT11(cStack_9,cStack_a) & 0xfe) * 2 | CONCAT11(cStack_9,cStack_a) & 0xfe00)
                   * 2] & 0x3ff],param_3);
    }
  }
  return local_f;
}

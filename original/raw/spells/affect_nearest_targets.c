#include "../original.h"

// 00515e30
/* Apply an action to the nearest N objects in a square of cells (3 x 3) that pass a filter; returns
   how many */

int affect_nearest_targets
              (undefined1 param_1,undefined4 *param_2,int param_3,int param_4,code *param_5,
              code *param_6)

{
  char cVar1;
  char cVar2;
  int iVar3;
  T_object *poVar4;
  uint uVar5;
  T_object *poVar6;
  int iVar7;
  T_object *poVar8;
  char local_10;
  char cStack_f;
  undefined2 local_e;
  struct __attribute__((packed)) { undefined4 local_c; int local_8; int local_4; } frame_c;

  frame_c.local_c = CONCAT31(((B3 *)((uint8_t *)&(frame_c.local_c) + 1))->v,(char)((ushort)*(undefined2 *)param_2 >> 8)) & 0xfffffffe;
  cVar1 = (char)(param_4 / 2);
  frame_c.local_c = CONCAT22(PART(frame_c.local_c,2,2),
                     CONCAT11((char)((ushort)*(undefined2 *)((int)param_2 + 2) >> 8),
                              (undefined1)frame_c.local_c)) & 0xfffffeff;
  poVar8 = (T_object *)0x0;
  iVar7 = 0;
  local_10 = (char)frame_c.local_c;
  cStack_f = (char)(frame_c.local_c >> 8);
  cStack_f = cStack_f + cVar1 * -2;
  for (frame_c.local_4 = param_4; local_e = CONCAT11(cStack_f,local_10 + cVar1 * -2), frame_c.local_4 != 0;
      frame_c.local_4 = frame_c.local_4 + -1) {
    for (frame_c.local_8 = param_4; frame_c.local_8 != 0; frame_c.local_8 = frame_c.local_8 + -1) {
      for (poVar6 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2]];
          poVar6 != (T_object *)0x0; poVar6 = object_by_id[poVar6->cell_next]) {
        cVar2 = (*param_5)(param_1,poVar6);
        if (cVar2 != '\0') {
          if (poVar8 == (T_object *)0x0) {
            *(undefined2 *)&poVar6->field_0x74 = 0;
          }
          else {
            *(ushort *)&poVar6->field_0x74 = poVar8->id;
          }
          iVar7 = iVar7 + 1;
          poVar8 = poVar6;
        }
      }
      local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
    }
    cStack_f = PART(local_e,1,1) + '\x02';
    frame_c.local_8 = 0;
  }
  if (param_6 != (code *)0x0) {
    frame_c.local_c = *param_2;
    frame_c.local_4 = 0;
    for (poVar6 = poVar8; poVar6 != (T_object *)0x0;
        poVar6 = object_by_id[*(short *)&poVar6->field_0x74]) {
      iVar3 = calc_distance_toroidal((short *)&frame_c.local_c,(short *)&poVar6->x);
      *(short *)&poVar6->field_0x87 = (short)iVar3;
    }
    if (iVar7 < 0) {
      iVar7 = 0;
    }
    if (param_3 < iVar7) {
      iVar7 = param_3;
    }
    iVar3 = iVar7;
    if (0 < iVar7) {
      do {
        frame_c.local_8 = iVar3;
        uVar5 = 0xfffffff;
        poVar4 = (T_object *)0x0;
        for (poVar6 = poVar8; poVar6 != (T_object *)0x0;
            poVar6 = object_by_id[*(short *)&poVar6->field_0x74]) {
          if (((poVar6->flags3 & 0x10) == 0) && (*(ushort *)&poVar6->field_0x87 < uVar5)) {
            poVar4 = poVar6;
            uVar5 = (uint)*(ushort *)&poVar6->field_0x87;
          }
        }
        if (poVar4 != (T_object *)0x0) {
          poVar4->flags3 = poVar4->flags3 | 0x10;
        }
        frame_c.local_8 = frame_c.local_8 + -1;
        iVar3 = frame_c.local_8;
      } while (frame_c.local_8 != 0);
    }
    poVar6 = poVar8;
    if (poVar8 != (T_object *)0x0) {
      do {
        if ((poVar6->flags3 & 0x10) != 0) {
          (*param_6)(param_1,poVar6);
        }
        poVar6 = object_by_id[*(short *)&poVar6->field_0x74];
      } while (poVar6 != (T_object *)0x0);
      for (; poVar8 != (T_object *)0x0; poVar8 = object_by_id[*(short *)&poVar8->field_0x74]) {
        *(undefined2 *)&poVar8->field_0x87 = 0;
        if ((poVar8->flags3 & 0x10) != 0) {
          poVar8->flags3 = poVar8->flags3 & 0xffffffef;
        }
        if ((poVar8->flags3 & 0x40) != 0) {
          delete_object(poVar8);
        }
      }
    }
  }
  return iVar7;
}

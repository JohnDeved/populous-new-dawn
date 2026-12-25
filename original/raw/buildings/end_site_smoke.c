#include "../original.h"

// 0040afd0
/* End the damage smoke on a shape within 16 turns and redraw the ground */

void end_site_smoke(T_person *person)

{
  undefined1 uVar2;
  undefined1 uVar3;
  ushort uVar1;
  T_object *poVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  int *piVar8;
  T_shape_entry *psVar9;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; int local_320[200]; } frame_324;

  if (person->class == 2) {
    uVar2 = person->tree_delay;
    uVar5 = (uint)objs0_mem[(short)person->sprite].shapes
                  [(short)((int)((int)(short)person->angle +
                                ((int)(short)person->angle >> 0x1f & 0x1ffU)) >> 9)];
    uVar3 = person->previous_state;
    psVar9 = shapes + uVar5;
    uVar1 = CONCAT11(uVar3,uVar2);
    local_326 = (char)(uVar1 & 0xfefe);
    cStack_325 = (char)((uVar1 & 0xfefe) >> 8);
    uVar1 = CONCAT11(cStack_325 - psVar9->origin_y,local_326 - psVar9->origin_x);
  }
  else {
    uVar1 = person->anchor_x;
    uVar5 = (uint)(byte)person->immediate_order;
    psVar9 = shapes + uVar5;
  }
  shape_cells(uVar5,uVar1,frame_324.local_320,&frame_324.uStack_324);
  iVar7 = 0;
  if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
    piVar8 = frame_324.local_320;
    do {
      for (poVar4 = object_by_id[*(short *)(*piVar8 + 6)]; poVar4 != (T_object *)0x0;
          poVar4 = object_by_id[poVar4->cell_next]) {
        if (((poVar4->class == 7) && (poVar4->model == 0x4c)) && (0 < *(short *)&poVar4->field_0x6c)
           ) {
          *(undefined2 *)&poVar4->field_0x6c = 0x10;
        }
      }
      piVar8 = piVar8 + 2;
      iVar7 = iVar7 + 1;
    } while (iVar7 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
  }
  local_326 = (char)uVar1;
  cStack_325 = (char)(uVar1 >> 8);
  uVar5 = (int)(psVar9->width + 1) >> 1;
  uVar6 = (int)(psVar9->depth + 1) >> 1;
  if (uVar5 <= uVar6) {
    uVar5 = uVar6;
  }
  queue_terrain_update
            (CONCAT22(frame_324.uStack_324,
                      CONCAT11(cStack_325 + psVar9->origin_y,local_326 + psVar9->origin_x)),uVar5,1)
  ;
  return;
}

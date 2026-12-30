#include "../original.h"

// 004b8220
/* Target ground height of a plan */

void building_plan_height(T_building_plan *building_plan)

{
  undefined1 uVar1;
  undefined1 uVar2;
  byte bVar3;
  T_object *poVar4;
  bool bVar5;
  short sVar6;
  int iVar7;
  ushort uVar8;
  uint uVar9;
  T_shape_entry *psVar10;
  uint uVar11;
  short *psVar12;
  T_object *poVar13;
  byte local_332;
  byte bStack_331;
  struct __attribute__((packed)) { T_position pStack_330; char gap_328[2]; ushort local_328; ushort uStack_326; undefined2 uStack_324; undefined2 uStack_322; undefined2 local_320; char tail[798]; } frame_330;

  bVar5 = false;
  uVar1 = *(undefined1 *)((int)&building_plan->x + 1);
  uVar2 = *(undefined1 *)((int)&building_plan->y + 1);
  frame_330.local_320 = CONCAT11(uVar2,uVar1);
  uVar8 = (&game_state.cells[0].building)[((frame_330.local_320 & 0xfe) * 2 | frame_330.local_320 & 0xfe00) * 2] & 0x3ff
  ;
  if (uVar8 != 0) {
    poVar4 = object_by_id[uVar8];
    poVar13 = (T_object *)0x0;
    if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
      poVar13 = poVar4;
    }
    if (poVar13 != (T_object *)0x0) {
      if (poVar13->class == 2) {
        bVar3 = poVar13->model;
      }
      else {
        if ((poVar13->class != 9) || (*(short *)&poVar13->field_0x92 == 0)) goto LAB_004b82c4;
        bVar3 = object_by_id[*(short *)&poVar13->field_0x92]->model;
      }
      if (bVar3 == 10) {
        bVar5 = true;
      }
    }
  }
LAB_004b82c4:
  if ((building_plan->building_model == 10) && (!bVar5)) {
    empty_42cfc0(CONCAT22(frame_330.pStack_330.x,CONCAT11(uVar2,uVar1)) & 0xfffffefe);
  }
  building_plan->placed_x = building_plan->x;
  building_plan->placed_y = building_plan->y;
  uVar8 = building_plan->cell;
  local_332 = (byte)uVar8;
  bStack_331 = (byte)(uVar8 >> 8);
  frame_330.pStack_330.x = (ushort)(local_332 & 0xfe) << 8;
  psVar10 = shapes + building_plan->shape;
  frame_330.pStack_330.y = (ushort)(bStack_331 & 0xfe) << 8;
  iVar7 = calc_point_height((uVar8 & 0xfe) << 8,(bStack_331 & 0xfffe) << 8);
  frame_330.pStack_330.height = (short)iVar7;
  frame_330.pStack_330.x = frame_330.pStack_330.x + (short)(((uint)psVar10->width * 0x100) / 2) * 2;
  frame_330.pStack_330.y = frame_330.pStack_330.y + (short)(((uint)psVar10->depth * 0x100) / 2) * 2;
  move_object((T_object *)building_plan,&frame_330.pStack_330);
  list_level_corners((ushort)building_plan->shape,building_plan->cell,(int)&frame_330.local_320,
                     (int *)&frame_330.uStack_324);
  bVar3 = building_plan->building_model;
  if (bVar3 != 10) {
    if ((bVar3 < 0xd) || (0xe < bVar3)) {
      if ((PART(level_flags_1,1,1) & 0x40) == 0) {
        sVar6 = average_corner_height(&frame_330.local_320,CONCAT22(frame_330.uStack_322,frame_330.uStack_324));
      }
      else {
        building_plan_outside_point(building_plan,&frame_330.local_328);
        iVar7 = calc_point_height(frame_330.local_328,frame_330.uStack_326);
        sVar6 = (short)iVar7;
      }
      psVar12 = &building_plan->height;
      *psVar12 = sVar6;
      uVar9 = (uint)*psVar12;
      uVar11 = uVar9 + 0x3f & 0xffffffc0;
      if ((int)(uVar9 - (uVar9 & 0xffffffc0)) <= (int)(uVar11 - uVar9)) {
        uVar11 = uVar9 & 0xffffffc0;
      }
      if ((int)uVar11 < 0x40) {
        uVar11 = 0x40;
      }
      if (0x400 < (int)uVar11) {
        uVar11 = 0x400;
      }
      *psVar12 = (short)uVar11;
      return;
    }
    building_plan->height = 1;
  }
  return;
}

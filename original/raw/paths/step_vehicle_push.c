#include "../original.h"

// 004ebec0
/* Drift and spin of a pushed vehicle */

void step_vehicle_push(T_object *param_1)

{
  short *psVar1;
  ushort uVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  bool bVar5;
  bool bVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  short sVar10;
  uint uVar11;
  short sVar12;
  int iVar13;
  byte bVar14;
  undefined2 local_26;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; short local_8; short local_6; short local_4; char tail[2]; } frame_10;

  if ((param_1->flags2 & 0x4000) != 0) {
    return;
  }
  psVar1 = &param_1->push_x;
  uVar2 = unit_type_array_vehicle[param_1->model].flags;
  if ((((*psVar1 == 0) && (param_1->push_y == 0)) && (param_1->push_height == 0)) &&
     (param_1->motion_timer == 0)) {
    return;
  }
  uVar3 = param_1->x;
  uVar4 = param_1->y;
  frame_10.local_10.height = param_1->height;
  bVar14 = param_1->physics;
  if ((param_1->flags3 & 8) != 0) {
    param_1->flags3 = param_1->flags3 & 0xfffffff7;
    uVar11 = (int)param_1->push_y >> 0x1f;
    iVar7 = ((int)param_1->push_y ^ uVar11) - uVar11;
    uVar11 = (int)*psVar1 >> 0x1f;
    iVar8 = ((int)*psVar1 ^ uVar11) - uVar11;
    if (iVar7 <= iVar8) {
      iVar7 = iVar8;
    }
    uVar11 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar11 >> 0xd | uVar11 * 0x80000;
    uVar11 = (iVar7 * 0x155) / (int)movement_types[bVar14].x1 + game_state.random % 0xaa;
    sVar10 = (short)uVar11;
    if ((uVar11 & 1) != 0) {
      sVar10 = -sVar10;
    }
    param_1->motion_timer = sVar10;
    if (param_1->push_height < 0x50) {
      *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 | 0x40000;
    }
    else {
      *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 & 0xfffbffff;
    }
  }
  param_1->angle = param_1->angle + param_1->motion_timer & 0x7ff;
  iVar7 = param_1->motion_timer * 0x1c;
  sVar10 = (short)((int)(iVar7 + (iVar7 >> 0x1f & 0x1fU)) >> 5);
  param_1->motion_timer = sVar10;
  frame_10.local_10.x = uVar3;
  frame_10.local_10.y = uVar4;
  if ((uVar2 & 1) != 0) {
    if (sVar10 == 0) {
      *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x20;
    }
    else {
      param_1->render_flags = param_1->render_flags & 0xffdf;
      uVar11 = (int)sVar10 >> 0x1f;
      if ((int)(((int)sVar10 ^ uVar11) - uVar11) < 0x29) {
        *(undefined2 *)&param_1->field_0x6c = 0;
      }
      else {
        *(short *)&param_1->field_0x6c =
             (short)((int)((int)sVar10 + ((int)sVar10 >> 0x1f & 3U)) >> 2);
        if (0x1c < *(ushort *)&param_1->field_0x6c) {
          *(undefined2 *)&param_1->field_0x6c = 0x1c;
        }
      }
    }
    if ((uVar2 & 1) != 0) goto LAB_004ec09a;
  }
  if ((param_1->field_0x94 & 4) != 0) {
    terrain_drift(&frame_10.local_10,&frame_10.local_8);
    *psVar1 = *psVar1 + frame_10.local_8;
    param_1->push_height = param_1->push_height + frame_10.local_6;
    param_1->push_y = param_1->push_y + frame_10.local_4;
  }
LAB_004ec09a:
  sVar10 = movement_types[param_1->physics].x1;
  iVar7 = (int)sVar10;
  sVar12 = movement_types[param_1->physics].y1;
  if ((int)*psVar1 < -iVar7) {
    *psVar1 = -sVar10;
  }
  if (iVar7 < *psVar1) {
    *psVar1 = sVar10;
  }
  if ((int)param_1->push_y < -iVar7) {
    param_1->push_y = -sVar10;
  }
  if (iVar7 < param_1->push_y) {
    param_1->push_y = sVar10;
  }
  if ((int)param_1->push_height < -(int)sVar12) {
    param_1->push_height = -sVar12;
  }
  if ((int)sVar12 < (int)param_1->push_height) {
    param_1->push_height = sVar12;
  }
  frame_10.local_10.x = frame_10.local_10.x + *psVar1;
  frame_10.local_10.height = frame_10.local_10.height + param_1->push_height;
  frame_10.local_10.y = frame_10.local_10.y + param_1->push_y;
  param_1->push_height = param_1->push_height - movement_types[bVar14].sink_limit;
  if ((param_1->flags2 & 2) == 0) {
    iVar7 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
    if (frame_10.local_10.height < (short)iVar7) {
      frame_10.local_10.height = (short)iVar7;
    }
  }
  move_object(param_1,&frame_10.local_10);
  local_26 = CONCAT11((char)(frame_10.local_10.y >> 8),(char)(frame_10.local_10.x >> 8));
  iVar7 = ((local_26 & 0xfe) * 2 | local_26 & 0xfe00) * 4;
  iVar8 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
  sVar10 = (short)iVar8;
  iVar8 = (int)sVar10;
  bVar6 = false;
  if ((uVar2 & 1) == 0) {
    bVar5 = false;
    if ((param_1->push_height != 0) && (param_1->height <= iVar8)) {
      bVar5 = true;
      param_1->height = sVar10;
      param_1->push_height = 0;
    }
    if (iVar8 < param_1->height) {
      iVar13 = 2;
    }
    else if ((terrain_categories[(&game_state.cells[0].category)[iVar7] & 0xf].kind & 1) == 0) {
      iVar13 = (int)*(short *)&movement_types[bVar14].field_0x16;
    }
    else {
      iVar9 = param_1->motion_timer * 0x10;
      iVar13 = (int)*(short *)&movement_types[bVar14].field_0x14;
      param_1->motion_timer = (short)((int)(iVar9 + (iVar9 >> 0x1f & 0x1fU)) >> 5);
    }
    if ((param_1->field_0x94 & 4) != 0) {
      param_1->height = sVar10;
    }
    if ((((param_1->height <= iVar8) && (*psVar1 != 0)) && (param_1->push_y != 0)) &&
       ((!bVar5 && ((param_1->counter & 1) == 0)))) {
      bVar6 = true;
    }
  }
  else {
    iVar13 = balloon_height(param_1,&param_1->x);
    uVar11 = (uint)param_1->push_height;
    if ((int)((uVar11 ^ (int)uVar11 >> 0x1f) - ((int)uVar11 >> 0x1f)) < 0x28) {
      if (param_1->height <= iVar13) {
        param_1->push_height = 0;
      }
    }
    else if ((param_1->height <= iVar8) && (param_1->push_height < 0)) {
      bVar6 = true;
      param_1->push_height =
           -(short)((int)(uVar11 * 0x10 + ((int)(uVar11 * 0x10) >> 0x1f & 0x1fU)) >> 5);
    }
    iVar13 = 8;
  }
  if (bVar6) {
    if ((terrain_categories[(&game_state.cells[0].category)[iVar7] & 0xf].kind & 1) == 0) {
      bVar14 = 0x41;
    }
    else {
      bVar14 = 3;
    }
    create_object(7,bVar14,param_1->tribe,(T_position *)&param_1->x);
  }
  sVar10 = *psVar1;
  iVar8 = (int)param_1->push_y;
  iVar9 = (int)sVar10;
  iVar7 = iVar9;
  if (iVar9 < 0) {
    iVar7 = -iVar9;
  }
  sVar12 = (short)iVar13;
  if (iVar7 < iVar13) {
    sVar10 = 0;
  }
  else if (iVar9 < 1) {
    sVar10 = sVar10 + sVar12;
  }
  else {
    sVar10 = sVar10 - sVar12;
  }
  *psVar1 = sVar10;
  iVar7 = iVar8;
  if (iVar8 < 0) {
    iVar7 = -iVar8;
  }
  if (iVar7 < iVar13) {
    param_1->push_y = param_1->push_y - param_1->push_y;
  }
  else if (iVar8 < 1) {
    param_1->push_y = param_1->push_y + sVar12;
  }
  else {
    param_1->push_y = param_1->push_y - sVar12;
  }
  param_1->flags2 = param_1->flags2 | 4;
  uVar11 = *(uint *)&param_1->field_0x92;
  *(uint *)&param_1->field_0x92 = uVar11 | 0x8000;
  *(uint *)&param_1->field_0x92 = uVar11 | 0xc000;
  return;
}

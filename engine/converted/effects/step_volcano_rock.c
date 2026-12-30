#include "../original.h"

// 004bc660
/* Fly a volcano rock; on landing it burns and makes a blast wave */

void step_volcano_rock(T_object *param_1)

{
  undefined2 uVar1;
  undefined2 uVar2;
  bool bVar3;
  bool bVar4;
  short sVar5;
  T_object *poVar6;
  short sVar7;
  int iVar8;
  short sVar9;
  byte bVar10;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; T_position local_8; char tail[2]; } frame_10;

  bVar3 = false;
  bVar4 = false;
  bVar10 = param_1->substate;
  if (bVar10 == 0) {
    param_1->substate = 1;
  }
  else if (bVar10 != 1) {
    if (bVar10 == 2) {
      bVar4 = true;
    }
    goto LAB_004bc6fe;
  }
  sVar7 = param_1->push_height + -0x20;
  param_1->push_height = sVar7;
  uVar1 = param_1->x;
  uVar2 = param_1->y;
  frame_10.local_10.x = uVar1 + param_1->push_x;
  frame_10.local_10.y = uVar2 + param_1->push_y;
  frame_10.local_10.height = param_1->height + sVar7;
  iVar8 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
  bVar3 = frame_10.local_10.height < (short)iVar8;
  if (bVar3) {
    param_1->substate = param_1->substate + 1;
    frame_10.local_10.height = (short)iVar8;
  }
  move_object(param_1,&frame_10.local_10);
LAB_004bc6fe:
  if (bVar4) {
    remove_object(param_1);
  }
  else {
    if (!bVar3) {
      sVar9 = 0;
      sVar7 = -(param_1->push_height / 2);
      frame_10.local_8.x = frame_10.local_10.x;
      frame_10.local_8.y = frame_10.local_10.y;
      iVar8 = 4;
      frame_10.local_8.height = frame_10.local_10.height;
      do {
        frame_10.local_8.height = frame_10.local_8.height + sVar7;
        frame_10.local_8.x = frame_10.local_8.x - param_1->push_x / 2;
        frame_10.local_8.y = frame_10.local_8.y - param_1->push_y / 2;
        if (param_1->model == 7) {
          poVar6 = create_object(7,3,param_1->tribe,&frame_10.local_8);
          if (poVar6 != (T_object *)0x0) {
            *(undefined2 *)&poVar6->field_0x6c = 0;
LAB_004bc7ae:
            poVar6->flags3 = poVar6->flags3 | 0x100;
            sVar5 = param_1->velocity_y;
            poVar6->velocity_x = param_1->velocity_x;
            poVar6->velocity_y = sVar5;
            poVar6->velocity_height = param_1->velocity_height;
          }
        }
        else {
          poVar6 = create_object(7,0x42,param_1->tribe,&frame_10.local_8);
          if (poVar6 != (T_object *)0x0) {
            *(undefined2 *)&poVar6->field_0x6c = 0;
            poVar6->sprite = poVar6->sprite + sVar9;
            poVar6->flags4 = poVar6->flags4 | 0x400000;
            goto LAB_004bc7ae;
          }
        }
        sVar9 = sVar9 + 4;
        sVar7 = sVar7 + -0x10;
        iVar8 = iVar8 + -1;
        if (iVar8 == 0) {
          return;
        }
      } while( true );
    }
    create_object(7,5,0,&frame_10.local_10);
    if (param_1->model == 7) {
      bVar10 = 3;
    }
    else {
      bVar10 = 0x42;
    }
    poVar6 = create_object(7,bVar10,0,&frame_10.local_10);
    if (poVar6 != (T_object *)0x0) {
      poVar6->flags4 = poVar6->flags4 | 0x400000;
    }
    poVar6 = create_object(7,1,param_1->tribe,&frame_10.local_10);
    if (poVar6 != (T_object *)0x0) {
      set_blast_parameters(poVar6,3,2,5,0x62,0x8c,1,1);
    }
    if (param_1->model == 7) {
      bVar10 = 0x3e;
    }
    else {
      bVar10 = 0x3f;
    }
    poVar6 = create_object(7,bVar10,0,&frame_10.local_10);
    if (poVar6 != (T_object *)0x0) {
      poVar6->flags4 = poVar6->flags4 | 0x400000;
      return;
    }
  }
  return;
}

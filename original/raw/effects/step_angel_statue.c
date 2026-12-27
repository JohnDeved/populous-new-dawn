#include "../original.h"

// 00479890
/* Crack the statue in steps and release the Angel */

void step_angel_statue(T_object *object)

{
  byte bVar1;
  T_object *poVar2;
  short sVar3;
  uint uVar4;
  int iVar5;
  T_object *poVar6;
  ushort uVar7;
  T_object *poVar8;
  undefined2 local_e;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  poVar8 = (T_object *)0x0;
  if (((*(ushort *)&object->field_0x74 != 0) &&
      (poVar6 = object_by_id[*(ushort *)&object->field_0x74], (poVar6->flags2 & 1) == 0)) &&
     (poVar6->class != 0)) {
    poVar8 = poVar6;
  }
  if (poVar8 == (T_object *)0x0) {
    *(undefined2 *)&object->field_0x74 = 0;
  }
  poVar6 = (T_object *)0x0;
  if (((*(ushort *)&object->field_0x72 != 0) &&
      (poVar2 = object_by_id[*(ushort *)&object->field_0x72], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar6 = poVar2;
  }
  if (poVar6 == (T_object *)0x0) {
    *(undefined2 *)&object->field_0x72 = 0;
  }
  if (poVar8 == (T_object *)0x0) {
    if (poVar6 == (T_object *)0x0) {
      local_e = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
      for (poVar8 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2]];
          poVar8 != (T_object *)0x0; poVar8 = object_by_id[poVar8->cell_next]) {
        if (((poVar8->class == 5) && (poVar8->model == 9)) && (poVar8->field_0x97 == '\x05')) {
          *(ushort *)&object->field_0x72 = poVar8->id;
          poVar6 = poVar8;
          break;
        }
      }
      if (poVar6 != (T_object *)0x0) goto LAB_0047997d;
      uVar7 = 0;
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      frame_8.local_8.height = object->height;
    }
    else {
LAB_0047997d:
      uVar7 = poVar6->angle;
      frame_8.local_8.x = poVar6->x;
      frame_8.local_8.y = poVar6->y;
      frame_8.local_8.height = poVar6->height + 600;
    }
    poVar8 = create_object(1,8,object->tribe,&frame_8.local_8);
    if (poVar8 != (T_object *)0x0) {
      uVar7 = uVar7 + 0x400 & 0x7ff;
      if ((poVar8->flags2 & 0x80) != 0) {
        poVar8->turn_to_x = uVar7;
      }
      poVar8->heading = uVar7;
      if ((poVar8->flags2 & 0x8000) != 0) {
        uVar7 = uVar7 + 0x400 & 0x7ff;
      }
      poVar8->angle = uVar7;
      poVar8->substate = 10;
      poVar8->flags2 = poVar8->flags2 | 0x40000000;
      *(ushort *)&object->field_0x74 = poVar8->id;
    }
    if (poVar6 == (T_object *)0x0) {
      object->substate = 4;
      object->flags2 = object->flags2 | 0x40000000;
      goto LAB_00479a1d;
    }
  }
  else {
LAB_00479a1d:
    if (poVar6 == (T_object *)0x0) goto LAB_00479a37;
  }
  objs0_mem[(short)poVar6->sprite].depth_bias = 10;
LAB_00479a37:
  if ((object->counter & 3) == 0) {
    play_sound(object,0xc5,0);
  }
  if (((poVar8 != (T_object *)0x0) && (bVar1 = object->substate, bVar1 != 0)) && (bVar1 < 4)) {
    if ((bVar1 == 3) || (bVar1 == 2)) {
      bVar1 = object->counter;
      poVar8->angle = 0x16;
      if ((bVar1 & 1) == 0) {
        poVar8->angle = 0xffea;
      }
    }
    else {
      if ((object->counter & 1) == 0) {
        *(short *)&object->field_0x6c = *(short *)&object->field_0x6c + 3;
      }
      if (*(short *)&object->field_0x6c < 0) {
        *(undefined2 *)&object->field_0x6c = 0;
      }
      if (0xaa < *(short *)&object->field_0x6c) {
        *(undefined2 *)&object->field_0x6c = 0xaa;
      }
      if (poVar6 != (T_object *)0x0) {
        uVar4 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
        poVar8->angle =
             ((short)(game_state.random % (uint)(int)*(short *)&object->field_0x6c) -
             *(short *)&object->field_0x6c / 2) + poVar6->angle + 0x400;
      }
    }
    poVar8->angle = poVar8->angle & 0x7ff;
  }
  switch(object->substate) {
  case 0:
    object->flags2 = object->flags2 | 0x40000000;
    *(undefined2 *)&object->field_0x6c = 5;
    object->substate = 1;
    return;
  case 1:
    if ((object->flags2 & 0x40000000) != 0) {
      object->flags2 = object->flags2 & 0xbfffffff;
      *(undefined2 *)&object->draw_stage = 0;
      *(undefined2 *)&object->field_0x76 = 4;
      poVar6->draw_stage = 4;
      set_scenery_model(poVar6,10,0x9d);
      *(short *)&object->field_0x76 = *(short *)&object->field_0x76 + -1;
      poVar6->draw_stage = poVar6->draw_stage - 1;
    }
    iVar5 = collapse_building_faces
                      (poVar6,1,1,poVar6->draw_stage,0,1,((object->counter & 3) == 0) + '\x02',
                       (int)*(short *)&object->draw_stage,1);
    if (iVar5 != 0) {
      *(short *)&object->draw_stage = *(short *)&object->draw_stage + 1;
      return;
    }
    *(undefined2 *)&object->draw_stage = 0;
    *(short *)&object->field_0x76 = *(short *)&object->field_0x76 + -1;
    poVar6->draw_stage = poVar6->draw_stage - 1;
    if (*(short *)&object->field_0x76 < 1) {
      object->substate = 2;
      object->flags2 = object->flags2 | 0x40000000;
      return;
    }
    break;
  case 2:
    if ((object->flags2 & 0x40000000) != 0) {
      *(undefined2 *)&object->field_0x70 = 1;
      object->flags2 = object->flags2 & 0xbfffffff;
    }
    sVar3 = *(short *)&object->field_0x70 + -1;
    *(short *)&object->field_0x70 = sVar3;
    if (sVar3 < 1) {
      object->substate = 3;
      object->flags2 = object->flags2 | 0x40000000;
      return;
    }
    break;
  case 3:
    if ((object->flags2 & 0x40000000) != 0) {
      *(undefined2 *)&object->field_0x70 = 0x18;
      object->flags2 = object->flags2 & 0xbfffffff;
      if (poVar8 != (T_object *)0x0) {
        poVar8->field_0xa8 = 4;
      }
      play_sound(object,0xb2,0);
    }
    sVar3 = *(short *)&object->field_0x70 + -1;
    *(short *)&object->field_0x70 = sVar3;
    if (sVar3 < 1) {
      object->substate = 4;
      object->flags2 = object->flags2 | 0x40000000;
      return;
    }
    break;
  case 4:
    if (poVar8 != (T_object *)0x0) {
      poVar8->field_0xa8 = 2;
    }
    if (poVar6 != (T_object *)0x0) {
      *(undefined2 *)&poVar6->field_0x7c = 1;
      objs0_mem[(short)poVar6->sprite].depth_bias = 5;
    }
    delete_object(object);
  }
  return;
}

#include "../original.h"

// 0050c840
/* At least 21 turns: level the site, convert or hurt people, remove swamps, burn trees */

void step_reincarnation_wave(T_object *object)

{
  uint uVar1;
  T_person *wild;
  bool bVar2;
  byte bVar3;
  T_object *poVar4;
  T_object *poVar5;
  int iVar6;
  ushort uVar7;
  int *piVar8;
  struct __attribute__((packed)) { T_position local_33c; char gap_334[2]; T_object * local_334; undefined8 local_330; int local_328; int local_324; int local_320; ushort local_31c[398]; } frame_33c;

  frame_33c.local_334 = object;
  iVar6 = 0;
  bVar2 = false;
  frame_33c.local_324 = object->tribe * 0xc65 + 0x89d1c8;
  if (object->substate == 0) {
    *(undefined2 *)&object->field_0x72 = 0xa0;
    frame_33c.local_33c.x = object->x;
    frame_33c.local_33c.y = object->y;
    uVar7 = 0;
    *(undefined2 *)&object->field_0x74 = 0xa0;
    frame_33c.local_33c.height = object->height + 200;
    do {
      poVar4 = create_object(7,0x3c,object->tribe,(T_position *)&object->x);
      if (poVar4 != (T_object *)0x0) {
        poVar4->height = object->height + -0x28;
        if ((poVar4->flags2 & 0x100000) == 0) {
          empty_unit_function(poVar4);
          poVar4->state = 0xb;
        }
        if (iVar6 % 5 == 0) {
          add_terrain_light(poVar4,1,1,0);
        }
        poVar4->turn_x = uVar7;
        uVar1 = poVar4->flags3;
        poVar4->flags3 = uVar1 | 0x100;
        poVar4->flags3 = uVar1 | 0x300;
        *(ushort *)&frame_33c.local_334->field_0x6e = poVar4->id;
        frame_33c.local_334 = poVar4;
      }
      iVar6 = iVar6 + 1;
      uVar7 = uVar7 + 0x40 & 0x7ff;
    } while (iVar6 < 0x20);
  }
  frame_33c.local_334 = (T_object *)((int)*(short *)&object->field_0x72 * (int)*(short *)&object->field_0x72);
  list_cells_around(&object->x,&frame_33c.local_320,&frame_33c.local_328);
  PART(frame_33c.local_330,4,4) = 0;
  if (0 < frame_33c.local_328) {
    piVar8 = &frame_33c.local_320;
    do {
      uVar7 = *(ushort *)(piVar8 + 1);
      PART(frame_33c.local_330,0,2) = (uVar7 & 0xfe) << 8;
      frame_33c.local_33c.height = 0;
      PART(frame_33c.local_330,2,2) = uVar7 & 0xfe00;
      PART(frame_33c.local_33c,0,4) = CONCAT22(uVar7,(ushort)frame_33c.local_330) & 0xfe00ffff;
      iVar6 = calc_squared_distance_toroidal((T_position *)&object->x,(T_position *)&frame_33c.local_330);
      if (iVar6 <= (int)frame_33c.local_334) {
        if (*(short *)(*piVar8 + 4) != object->height) {
          step_terrain_height(*piVar8,object->height,0x80,1);
        }
        for (wild = (T_person *)object_by_id[*(short *)(*piVar8 + 6)]; wild != (T_person *)0x0;
            wild = (T_person *)object_by_id[wild->cell_next]) {
          bVar3 = wild->class;
          if (bVar3 == 1) {
            if (wild->tribe == -1) {
              if ((wild->model == 1) && ((object->field_0x76 & 1) != 0)) {
                convert_wild_person(wild,object->tribe,(short *)&wild->x);
                create_object(7,0x3a,object->tribe,(T_position *)&wild->x);
              }
            }
            else if (((((object->field_0x76 & 2) != 0) && (object->tribe != wild->tribe)) &&
                     (1 < wild->model)) && ((wild->model < 7 && (wild->state != 0x1a)))) {
              if ((wild->flags2 & 0x100000) == 0) {
                wild->previous_state = wild->state;
                empty_unit_function(wild);
                wild->state = 0x1a;
                init_object_state((T_object *)wild);
              }
              damage_person(wild,object->tribe,person_types[wild->model].life >> 1,'\0');
            }
          }
          else if (bVar3 == 5) {
            if ((((unit_type_array_scenery[wild->model].flags & 0x200) == 0) &&
                (bVar2 = true, (*(byte *)((int)wild->orders + 5) & 4) == 0)) &&
               ((unit_type_array_scenery[wild->model].flags & 0x20) != 0)) {
              create_object(7,5,object->tribe,&frame_33c.local_33c);
            }
          }
          else if ((bVar3 == 7) && (wild->model == 0x12)) {
            delete_object(wild);
          }
        }
      }
      piVar8 = piVar8 + 2;
      PART(frame_33c.local_330,4,4) = PART(frame_33c.local_330,4,4) + 1;
    } while (PART(frame_33c.local_330,4,4) < frame_33c.local_328);
  }
  if (object->substate < 0x10) {
    *(short *)&object->field_0x72 = *(short *)&object->field_0x72 + 0xa0;
    *(short *)&object->field_0x74 = *(short *)&object->field_0x74 + 0xa0;
  }
  if (*(short *)&object->field_0x72 < 0) {
    *(undefined2 *)&object->field_0x72 = 0;
  }
  if (0xa00 < *(short *)&object->field_0x72) {
    *(undefined2 *)&object->field_0x72 = 0xa00;
  }
  if (*(short *)&object->field_0x74 < 0) {
    *(undefined2 *)&object->field_0x74 = 0;
  }
  if (0x800 < *(short *)&object->field_0x74) {
    *(undefined2 *)&object->field_0x74 = 0x800;
  }
  poVar4 = object_by_id[*(ushort *)&object->field_0x6e];
  if (object_by_id[0] < poVar4) {
    do {
      poVar5 = create_object(7,0x3d,object->tribe,(T_position *)&poVar4->x);
      if (poVar5 != (T_object *)0x0) {
        poVar5->height = poVar4->height;
        poVar5->speed = 0x30;
        poVar5->turn_x = poVar4->turn_x;
      }
      poVar4->turn_x = poVar4->turn_x + 0x5b & 0x7ff;
      frame_33c.local_33c.x = object->x;
      frame_33c.local_33c.y = object->y;
      frame_33c.local_33c.height = object->height;
      move_by_angle(&frame_33c.local_33c,poVar4->turn_x,*(short *)&object->field_0x74);
      poVar4->velocity_x = frame_33c.local_33c.x - poVar4->x;
      poVar4->velocity_y = frame_33c.local_33c.y - poVar4->y;
      move_object(poVar4,&frame_33c.local_33c);
      poVar4 = object_by_id[*(ushort *)&poVar4->field_0x6e];
    } while (object_by_id[0] < poVar4);
  }
  bVar3 = object->substate + 1;
  object->substate = bVar3;
  if (0x14 < bVar3) {
    poVar4 = object_by_id[*(ushort *)&object->field_0x6e];
    if (object_by_id[0] < poVar4) {
      do {
        remove_object(poVar4);
        poVar4 = object_by_id[*(ushort *)&poVar4->field_0x6e];
      } while (object_by_id[0] < poVar4);
    }
    *(undefined2 *)&object->field_0x6e = 0;
    if (!bVar2) {
      *(uint *)(frame_33c.local_324 + 0x93d) = *(uint *)(frame_33c.local_324 + 0x93d) & 0xfffffffe;
      remove_object(object);
    }
  }
  return;
}

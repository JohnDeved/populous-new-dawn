#include "../original.h"

// 00404c80
/* Count down to the next birth and create the new Brave */

void step_hut_birth(T_building *building)

{
  sbyte shape;
  char allowed;
  T_object *brave;
  T_object *wild;
  T_object *smoke;
  T_cell *cell;
  ushort door [2];
  ushort goal [2];
  T_position place;

  allowed = 0;
  if ((unit_type_array_building[building->model].flags & 0x400) == 0) {
    return;
  }
  if ((building->counter & 3) == 0) {
    allowed = birth_allowed(building->tribe,0);
    if (allowed == 0) {
      building->progress = 0;
    }
    else {
      int needed = birth_work_needed(building->tribe,building->model);
      building->progress = building->progress + (short)((building->inside + 1) * 0x200 / 0x100);
      if (needed <= building->progress) {
        building->building_flags |= 0x4000;
        building->progress = (short)needed;
      }
    }
  }
  if ((building->building_flags & 0x4000) == 0) {
    return;
  }
  building->building_flags &= 0xbfff;
  building->progress = 0;
  if (allowed == 0) {
    return;
  }
  shape = objs0_mem[(short)building->sprite].shapes[(short)building->angle / 0x200];
  place.x = building->anchor_x - shapes[shape].origin_x * 0x100 + shapes[shape].inside_x * 0x40;
  place.y = building->anchor_y - shapes[shape].origin_y * 0x100 + shapes[shape].inside_y * 0x40;
  place.height = 0;
  *(int *)creation_args_top = (short)place.x;
  *(int *)&creation_args_top->field_0x4 = (short)place.y;
  creation_args_top->unit_ptr = (T_object *)(int)(short)building->angle;
  *(undefined4 *)&creation_args_top->field_0xc = 0;
  *(undefined4 *)&creation_args_top->field_0x10 = 0;
  creation_args_top = creation_args_top + 1;
  has_creation_args = 1;
  brave = create_object(1,2,building->tribe,&place);
  if (brave == (T_object *)0x0) {
    return;
  }
  if (building->tribe == player_tribe) {
    play_sound(brave,0x28,0);
  }
  wild = wild_people;
  if ((wild != (T_object *)0x0) && (wild->state != 0x20) &&
      (wild_person_protected(wild) == 0) && ((wild->flags2 & 0x100000) == 0)) {
    wild->field_0x7d = wild->state;
    empty_unit_function(wild);
    wild->state = 3;
    init_object_state(wild);
  }
  shape = objs0_mem[(short)building->sprite].shapes[(short)building->angle / 0x200];
  place.x = building->anchor_x - shapes[shape].origin_x * 0x100 + shapes[shape].outside_x * 0x40;
  place.y = building->anchor_y - shapes[shape].origin_y * 0x100 + shapes[shape].outside_y * 0x40;
  place.height = 0;
  door[0] = place.x;
  door[1] = place.y;
  smoke = create_object(7,0x3c,building->tribe,&place);
  if (smoke != (T_object *)0x0) {
    *(undefined2 *)&smoke->field_0x6c = 0x10;
    set_object_model(&smoke->sprite,0x29,0x5a1);
  }
  if (building->class == 9) {
    building_plan_outside_point(building,(short *)door);
  }
  else {
    building_outside_point(building,(short *)door);
  }
  place.x = door[0];
  place.y = door[1];
  place.height = 0;
  move_by_angle(&place,building->angle + 0x200 & 0x7ff,0x200);
  goal[0] = place.x;
  goal[1] = place.y;
  cell = (T_cell *)cell_at_point(goal);
  if ((cell->flags & 0x200) != 0) {
    building_outside_point((T_building *)object_by_id[cell->building & 0x3ff],(short *)goal);
  }
  *(undefined4 *)&brave->field_0x68 = *(undefined4 *)goal;
  center_in_cell(&brave->field_0x68);
  brave->field_0x82 = 0;
}

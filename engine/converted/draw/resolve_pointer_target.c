#include "../original.h"

// 0046e250
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void resolve_pointer_target(void)

{
  T_object *poVar1;
  byte bVar2;
  byte bVar3;
  T_building *object;
  T_coords_xy local_4;

  pointer_target_flags = 0;
  PART(ground_cell,2,1) = 0;
  local_4.x = -1;
  local_4.y = -1;
  ground_point = -1;
  _DAT_0087cae0 = -1;
  if (((*(uint32_t *)&render_state_flags) & 4) != 0) {
    PART(ground_cell,2,1) = 1;
    PART(ground_cell,0,1) = pointer_cell_x & 0xfe;
    PART(ground_cell,1,1) = pointer_cell_y & 0xfe;
    locate_pointer_in_cell(&pointer_point);
    (*(uint32_t *)&ground_point) = (*(uint32_t *)&pointer_point);
  }
  if ((((hovered_person != 0) && (poVar1 = object_by_id[hovered_person], poVar1 != (T_object *)0x0))
      && (poVar1->class == 1)) &&
     ((poVar1->tribe == player_tribe && (*(short *)&poVar1->field_0x9f != 0)))) {
    hovered_person = 0;
    hovered_model = *(ushort *)&poVar1->field_0x9f;
  }
  (*(uint32_t *)&target_point) = (*(uint32_t *)&pointer_point);
  if (hovered_person == 0) {
    if (hovered_model != 0) {
      (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 4;
      object = (T_building *)object_by_id[hovered_model];
      if ((object->class == 6) && (object->model == 9)) {
        hovered_model = object->annex;
        object = (T_building *)object_by_id[hovered_model];
      }
      if (object->class == 2) {
        building_inside_point(object,&local_4.x);
      }
      else {
        local_4.x = object->x;
        local_4.y = object->y;
      }
      pointer_cell_x = PART(local_4.x,1,1);
      pointer_cell_y = PART(local_4.y,1,1);
      (*(uint32_t *)&target_point) = (*(uint32_t *)&local_4);
    }
  }
  else {
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 4;
    poVar1 = object_by_id[hovered_person];
    pointer_cell_x = (byte)(poVar1->x >> 8);
    pointer_cell_y = (byte)(poVar1->y >> 8);
    target_point = poVar1->x;
    PART(target_point,2,2) = poVar1->y;
  }
  bVar3 = pointer_cell_y;
  bVar2 = pointer_cell_x;
  pointer_cell_x = pointer_cell_x & 0xfe;
  pointer_cell_y = pointer_cell_y & 0xfe;
  local_4.x = CONCAT11(bVar3,bVar2) & 0xfefe;
  local_4.y = 0;
  target_cell = (*(uint32_t *)&local_4);
  if (((*(uint32_t *)&render_state_flags) & 4) != 0) {
    pointer_target_flags = pointer_target_flags | 1;
    target_cell_x = pointer_cell_x;
    target_cell_y = pointer_cell_y;
  }
  if (((PART(session_flags,2,1) & 0x40) != 0) && (((*(uint32_t *)&render_state_flags) & 0x100) == 0)) {
    hovered_person = 0;
  }
  return;
}

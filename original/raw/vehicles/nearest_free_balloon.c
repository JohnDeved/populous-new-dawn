#include "../original.h"

// 00466920
/* Nearest balloon a person may board, between two distances; the list holds balloons only */

T_object * nearest_free_balloon(T_object *object,T_position *param_2,int param_3,int param_4)

{
  T_object *object_00;
  bool bVar1;
  char cVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  T_object *local_4;

  local_4 = (T_object *)0x0;
  iVar5 = param_4 * param_4;
  for (object_00 = balloons; object_00 != (T_object *)0x0; object_00 = object_00->next_in_list) {
    iVar3 = calc_squared_distance_toroidal(param_2,(T_position *)&object_00->x);
    if ((param_3 * param_3 <= iVar3) && (iVar3 < iVar5)) {
      bVar1 = false;
      if ((((object_00->field_0x94 & 1) == 0) &&
          (((char)object_00->field_0x9e < unit_type_array_vehicle[object_00->model].seats &&
           (cVar2 = vehicle_boardable(object_00), cVar2 != '\0')))) &&
         ((object_00->field_0x9e == '\0' ||
          (object_by_id[*(ushort *)&object_00->field_0x7a]->tribe == object->tribe)))) {
        bVar1 = true;
      }
      if ((bVar1) &&
         ((game_state.tribes[object->tribe].player_type != 1 ||
          (iVar4 = vehicle_task(object_00), iVar4 == 0)))) {
        iVar5 = iVar3;
        local_4 = object_00;
      }
    }
  }
  return local_4;
}

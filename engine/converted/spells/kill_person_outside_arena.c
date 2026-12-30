#include "../original.h"

// 00478820
/* During the Armageddon fight, set a person's life to 0 beyond 4608 units from the centre */

void kill_person_outside_arena(T_object *object,T_object *object2)

{
  int iVar1;

  if ((1 < object->substate) && (*(short *)&object->field_0x7a == 0)) {
    iVar1 = calc_squared_distance_toroidal((T_position *)&object->x,(T_position *)&object2->x);
    if (0x1440000 < iVar1) {
      *(undefined2 *)&object2->field_0x6e = 0;
    }
  }
  return;
}

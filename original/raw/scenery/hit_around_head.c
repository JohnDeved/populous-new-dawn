#include "../original.h"

// 004a9030
/* A Head damages buildings in 3 x 3 cells and, on arrival, removes plans and burns trees */

void hit_around_head(T_object *object,char flying)

{
  byte model;
  T_cell *cell;
  T_building *found;
  T_object *tree;
  byte x;
  byte y;
  ushort damage;
  T_building *building;
  int i;
  struct { T_cell *cell; ushort at; } around[9];

  x = (byte)(object->x >> 8) & 0xfe;
  y = (byte)(object->y >> 8) & 0xfe;
  around[0].at = CONCAT11(y + 2,x - 2);
  around[1].at = CONCAT11(y + 2,x);
  around[2].at = CONCAT11(y + 2,x + 2);
  around[3].at = CONCAT11(y,x + 2);
  around[4].at = CONCAT11(y - 2,x + 2);
  around[5].at = CONCAT11(y - 2,x);
  around[6].at = CONCAT11(y - 2,x - 2);
  around[7].at = CONCAT11(y,x - 2);
  around[8].at = CONCAT11(y,x);
  for (i = 0; i < 9; i = i + 1) {
    around[i].cell = (T_cell *)((byte *)game_state.cells +
                                ((around[i].at & 0xfe) * 2 | around[i].at & 0xfe00) * 4);
  }
  i = 0;
  do {
    cell = around[i].cell;
    if ((cell->building & 0x3ff) == 0) {
LAB_004a92d4:
      if (flying == '\0') {
        for (tree = object_by_id[(short)cell->first_object]; tree != (T_object *)0x0;
            tree = object_by_id[tree->cell_next]) {
          if (((tree->class == 5) && (model = tree->model, model != 0xb)) &&
              (((tree->field_0x90 & 4) == 0 &&
               ((unit_type_array_scenery[model].flags & 0x20) != 0)))) {
            if (model == 10) {
              *(undefined2 *)&tree->field_0x7c = 0;
              tree->field_0x90 = tree->field_0x90 | 4;
            }
            else if ((tree->flags2 & 0x100000) == 0) {
              empty_unit_function(tree);
              tree->state = 5;
              init_object_state(tree);
            }
          }
        }
      }
    }
    else {
      found = (T_building *)object_by_id[cell->building & 0x3ff];
      building = (T_building *)0x0;
      if (((found->flags2 & 1) == 0) && (found->class != 0)) {
        building = found;
      }
      if (building == (T_building *)0x0) goto LAB_004a92d4;
      if ((cell->flags & 0x200) != 0) {
        damage = unit_type_array_building[building->model].damage_per_log;
        if (flying != '\0') {
          damage = damage >> 2;
        }
        damage_building(building,damage,-1);
        goto LAB_004a92d4;
      }
      if (flying == '\0') {
        remove_building_plan(building);
        goto LAB_004a92d4;
      }
    }
    i = i + 1;
  } while (i < 9);
  return;
}

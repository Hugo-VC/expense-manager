package com.example.expensemanager.repository;

import com.example.expensemanager.model.ExpenseCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExpenseCategoryRepository extends JpaRepository<ExpenseCategory, Long> {

    // Filtra por tipo de transacción (tipo_id en expenses_categories)
    List<ExpenseCategory> findByTipo_Id(Long tipoId);
}

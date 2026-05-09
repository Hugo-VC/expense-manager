package com.example.expensemanager.services;

import com.example.expensemanager.model.Expense;
import com.example.expensemanager.model.ExpenseCategory;
import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.ExpenseCategoryRepository;
import com.example.expensemanager.repository.ExpenseRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class ExpenseService {

    private final ExpenseRepository repository;
    private final ExpenseCategoryRepository expenseCategoryRepository;

    public ExpenseService(ExpenseRepository repository, ExpenseCategoryRepository expenseCategoryRepository) {
        this.repository = repository;
        this.expenseCategoryRepository = expenseCategoryRepository;
    }

    public List<Expense> getAll() {
        return repository.findAll();
    }

    // Obtener gastos de un usuario
    public List<Expense> getByUser(User user) {
        List<Expense> expenses = repository.findByUser(user);
        return expenses != null ? expenses : new ArrayList<>();
    }


    public Expense save(Expense expense) {
        return repository.save(expense);
    }

    public void delete(Long id) {
        repository.deleteById(id);
    }

    public Expense getById(Long id) {
    return repository.findById(id)
            .orElseThrow(() -> new RuntimeException("Gasto no encontrado"));
    }

    public void deleteExpense(Long id) {
        if (!repository.existsById(id)) {
            throw new RuntimeException("La transacción con ID " + id + " no existe.");
        }

        repository.deleteById(id);
    }

    public List<ExpenseCategory> getAllExpenseCategories() {
        return expenseCategoryRepository.findAll();
    }

    public List<ExpenseCategory> getExpenseCategoriesByTipoId(Long tipoId) {
        return expenseCategoryRepository.findByTipo_Id(tipoId);
    }

    public ExpenseCategory getExpenseCategoryById(Long id) {
        return expenseCategoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("ExpenseCategory con ID " + id + " no existe."));
    }

    @Transactional
    public void deleteAllByUser(User user) {
        repository.deleteAllByUserId(user.getId());
    }

}

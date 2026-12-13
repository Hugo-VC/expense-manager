package com.example.expensemanager.controller;

import com.example.expensemanager.model.Expense;
import com.example.expensemanager.model.ExpenseCategory;
import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.ExpenseRepository;
import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.services.ExpenseService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseService service;
    private final UserRepository userRepository;
    private final ExpenseRepository expenseRepository;

    public ExpenseController(ExpenseService service, UserRepository userRepository, ExpenseRepository expenseRepository) {
        this.service = service;
        this.userRepository = userRepository;
        this.expenseRepository = expenseRepository;
    }

    @GetMapping
    public List<Expense> getAll(HttpServletRequest request) {
        return expenseRepository.findByUserId(Long.valueOf(request.getAttribute("userId").toString()));
    }

    // ✅ Obtener gastos del usuario logueado
    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getMyExpenses(HttpServletRequest request) {
        Object userIdAttr = request.getAttribute("userId");

        // 🛑 Si no hay userId (token inválido o no pasado)
        if (userIdAttr == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Token inválido o usuario no autenticado"));
        }

        Long userId;
        try {
            userId = Long.parseLong(userIdAttr.toString());
        } catch (NumberFormatException e) {
            return ResponseEntity.status(HttpServletResponse.SC_BAD_REQUEST)
                    .body(Map.of("message", "Formato de usuario inválido en token"));
        }

        // 🔍 Buscar usuario
        User user = userRepository.findById(userId).orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Usuario no encontrado"));
        }

        // 🧾 Obtener gastos del usuario
        List<Expense> expenses = service.getByUser(user);

        // 🔹 Siempre devolvemos una respuesta con formato JSON consistente
        Map<String, Object> response = Map.of(
            "message", expenses == null || expenses.isEmpty()
                    ? "No tienes transacciones todavía"
                    : "Transacciones encontradas",
            "expenses", expenses == null ? List.of() : expenses
        );

        return ResponseEntity.ok(response);
    }

    @PostMapping("/reset")
    public ResponseEntity<?> resetMyExpenses(HttpServletRequest request) {
        Object userIdAttr = request.getAttribute("userId");
        if (userIdAttr == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Token inválido o usuario no autenticado"));
        }

        Long userId = Long.valueOf(userIdAttr.toString());
        User user = userRepository.findById(userId).orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Usuario no encontrado"));
        }

        service.deleteAllByUser(user);
        return ResponseEntity.ok(Map.of("message", "Todas tus transacciones han sido eliminadas."));
    }

    @PostMapping
    public ResponseEntity<?> createExpense(@RequestBody Expense expense, HttpServletRequest request) {
        Object userIdAttr = request.getAttribute("userId");
        if (userIdAttr == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Token inválido o usuario no autenticado"));
        }

        Long userId = Long.valueOf(userIdAttr.toString());
        User user = userRepository.findById(userId).orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "Usuario no encontrado"));
        }

        expense.setUser(user);

        // Aseguramos que la referencia a ExpenseCategory sea una entidad gestionada.
        // (El frontend envía { id } para expenseCategory, y así evitamos problemas de deserialización/persistencia.)
        if (expense.getExpenseCategory() != null && expense.getExpenseCategory().getId() != null) {
            expense.setExpenseCategory(
                    service.getExpenseCategoryById(expense.getExpenseCategory().getId())
            );
        }

        expense.setId(null);
        Expense savedExpense = service.save(expense);

        return ResponseEntity.ok(Map.of(
                "message", "Transacción creada exitosamente",
                "expense", savedExpense
        ));
    }


    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteExpense(@PathVariable Long id, HttpServletRequest request) {
        Long userId = Long.valueOf(request.getAttribute("userId").toString());
        Optional<Expense> expense = expenseRepository.findByIdAndUserId(id, userId);
        if (expense.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        expenseRepository.delete(expense.get());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Expense> updateExpense(@PathVariable Long id, @RequestBody Expense expenseDetails,
                                                HttpServletRequest request) {
        Long userId = Long.valueOf(request.getAttribute("userId").toString());
        Optional<Expense> expenseOptional = expenseRepository.findByIdAndUserId(id, userId);

        if (!expenseOptional.isPresent()) {
            return ResponseEntity.notFound().build();
        }

        Expense expense = expenseOptional.get();
        expense.setDescription(expenseDetails.getDescription());
        expense.setCategory(expenseDetails.getCategory());
        expense.setAmount(expenseDetails.getAmount());
        expense.setDate(expenseDetails.getDate());
        if (expenseDetails.getExpenseCategory() != null && expenseDetails.getExpenseCategory().getId() != null) {
            expense.setExpenseCategory(
                    service.getExpenseCategoryById(expenseDetails.getExpenseCategory().getId())
            );
        } else {
            expense.setExpenseCategory(null);
        }

        Expense updatedExpense = expenseRepository.save(expense);
        return ResponseEntity.ok(updatedExpense);
    }

    // ✅ Obtener todas las categorías de gasto (opcional para el usuario)
    @GetMapping("/expense-categories")
    public ResponseEntity<List<Map<String, Object>>> getExpenseCategories(
            @RequestParam(required = false) Long tipoId
    ) {
        List<Map<String, Object>> categories = new ArrayList<>();

        List<ExpenseCategory> cats = (tipoId == null)
                ? service.getAllExpenseCategories()
                : service.getExpenseCategoriesByTipoId(tipoId);

        for (ExpenseCategory cat : cats) {
            categories.add(Map.of("id", cat.getId(), "name", cat.getName()));
        }

        return ResponseEntity.ok(categories);
    }






}

package com.example.expensemanager.repository;

import com.example.expensemanager.model.Expense;
import com.example.expensemanager.model.User;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByUser(User user);

    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM Expense e WHERE e.user.id = :userId")
    void deleteAllByUserId(@Param("userId") Long userId);
}
